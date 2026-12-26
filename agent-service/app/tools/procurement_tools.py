from datetime import datetime, timedelta, timezone
from typing import Any

from bson import ObjectId
from pydantic import BaseModel, Field

from app.tools.procurement import (
    compute_order_quantity,
    compute_reorder_point,
    exponential_smoothing_forecast,
    score_suppliers,
)
from app.tools.registry import ToolContext, ToolDefinition, ToolRegistry


class ProductLookupArgs(BaseModel):
    sku_or_id: str = Field(..., min_length=1, description="Product SKU (e.g. GRN-001) or ObjectId")


class SalesHistoryArgs(BaseModel):
    sku_or_id: str = Field(..., min_length=1)
    days: int = Field(default=30, ge=1, le=90)


class ForecastDemandArgs(BaseModel):
    history: list[float] = Field(..., min_length=1)
    alpha: float = Field(default=0.3, gt=0.0, lt=1.0)
    initial_forecast: float | None = None


class ComputeRopArgs(BaseModel):
    d: float = Field(..., ge=0.0)
    lead_time_days: int = Field(..., ge=1)
    sigma: float = Field(..., ge=0.0)
    z: float = Field(default=1.65, gt=0.0)
    review_period_days: int = Field(default=7, ge=1)
    current_stock: int = Field(default=0, ge=0)


class GetQuoteArgs(BaseModel):
    supplier_id: str = Field(..., min_length=1)
    product_id: str = Field(..., min_length=1)
    quantity: int = Field(..., ge=1, le=10000)


class RankSuppliersArgs(BaseModel):
    candidates: list[dict[str, Any]] = Field(..., min_length=1)


class DraftPoArgs(BaseModel):
    product_id: str = Field(..., min_length=1)
    supplier_id: str = Field(..., min_length=1)
    quantity: int = Field(..., ge=1, le=10000)


async def _find_product(ctx: ToolContext, sku_or_id: str) -> dict[str, Any] | None:
    if ObjectId.is_valid(sku_or_id):
        doc = await ctx.db["products"].find_one({"_id": ObjectId(sku_or_id), "isActive": True})
        if doc:
            return doc
    return await ctx.db["products"].find_one(
        {"sku": sku_or_id.upper().strip(), "isActive": True}
    )


async def get_sales_history_handler(args: SalesHistoryArgs, ctx: ToolContext) -> dict[str, Any]:
    product = await _find_product(ctx, args.sku_or_id)
    if not product:
        return {"ok": False, "error": f"Product '{args.sku_or_id}' not found."}

    since = datetime.now(timezone.utc) - timedelta(days=args.days)
    cursor = (
        ctx.db["sales_daily"]
        .find({"productId": product["_id"], "date": {"$gte": since}})
        .sort("date", 1)
    )
    rows = await cursor.to_list(length=args.days + 5)
    units = [int(r["unitsSold"]) for r in rows]
    avg = sum(units) / len(units) if units else 0.0
    variance = sum((u - avg) ** 2 for u in units) / len(units) if units else 0.0
    return {
        "ok": True,
        "productId": str(product["_id"]),
        "sku": product["sku"],
        "name": product["name"],
        "days": len(units),
        "unitsHistory": units,
        "averageDailyUnits": round(avg, 2),
        "sigma": round(variance**0.5, 2),
    }


async def get_stock_handler(args: ProductLookupArgs, ctx: ToolContext) -> dict[str, Any]:
    product = await _find_product(ctx, args.sku_or_id)
    if not product:
        return {"ok": False, "error": f"Product '{args.sku_or_id}' not found."}

    stocks = await ctx.db["stock"].find({"productId": product["_id"]}).to_list(length=20)
    total_stock = sum(int(s["quantity"]) for s in stocks)
    return {
        "ok": True,
        "productId": str(product["_id"]),
        "sku": product["sku"],
        "name": product["name"],
        "totalStock": total_stock,
        "reorderPoint": int(product["reorderPoint"]),
        "safetyStock": int(product["safetyStock"]),
        "lowStock": total_stock <= int(product["reorderPoint"]),
    }


async def forecast_demand_handler(args: ForecastDemandArgs, _ctx: ToolContext) -> dict[str, Any]:
    forecast = exponential_smoothing_forecast(
        args.history,
        alpha=args.alpha,
        initial_forecast=args.initial_forecast,
    )
    return {"ok": True, "forecastDailyDemand": forecast, "alpha": args.alpha}


async def compute_rop_handler(args: ComputeRopArgs, _ctx: ToolContext) -> dict[str, Any]:
    rop = compute_reorder_point(
        d=args.d,
        lead_time_days=args.lead_time_days,
        sigma=args.sigma,
        z=args.z,
    )
    order_qty = compute_order_quantity(
        d=args.d,
        lead_time_days=args.lead_time_days,
        review_period_days=args.review_period_days,
        sigma=args.sigma,
        current_stock=args.current_stock,
        z=args.z,
    )
    return {"ok": True, "reorderPoint": rop, "recommendedOrderQuantity": order_qty}


async def list_suppliers_handler(args: ProductLookupArgs, ctx: ToolContext) -> dict[str, Any]:
    product = await _find_product(ctx, args.sku_or_id)
    if not product:
        return {"ok": False, "error": f"Product '{args.sku_or_id}' not found."}

    sp_docs = await ctx.db["supplier_products"].find({"productId": product["_id"]}).to_list(length=20)
    suppliers_out: list[dict[str, Any]] = []
    for sp in sp_docs:
        sup = await ctx.db["suppliers"].find_one({"_id": sp["supplierId"], "isActive": True})
        if sup:
            suppliers_out.append(
                {
                    "supplierId": str(sup["_id"]),
                    "name": sup["name"],
                    "rating": float(sup["rating"]),
                    "lead_time_days": int(sup["leadTimeDays"]),
                    "price": int(sp["unitPricePaise"]),
                }
            )
    return {
        "ok": True,
        "productId": str(product["_id"]),
        "sku": product["sku"],
        "suppliers": suppliers_out,
    }


async def get_quote_handler(args: GetQuoteArgs, ctx: ToolContext) -> dict[str, Any]:
    if not ObjectId.is_valid(args.supplier_id) or not ObjectId.is_valid(args.product_id):
        return {"ok": False, "error": "Invalid supplier_id or product_id."}
    sp = await ctx.db["supplier_products"].find_one(
        {"supplierId": ObjectId(args.supplier_id), "productId": ObjectId(args.product_id)}
    )
    sup = await ctx.db["suppliers"].find_one({"_id": ObjectId(args.supplier_id), "isActive": True})
    if not sp or not sup:
        return {"ok": False, "error": "Supplier quote not available for this product."}

    unit_paise = int(sp["unitPricePaise"])
    total_paise = unit_paise * args.quantity
    return {
        "ok": True,
        "supplierId": args.supplier_id,
        "supplierName": sup["name"],
        "productId": args.product_id,
        "quantity": args.quantity,
        "unitPricePaise": unit_paise,
        "totalPaise": total_paise,
        "leadTimeDays": int(sup["leadTimeDays"]),
        "rating": float(sup["rating"]),
    }


async def rank_suppliers_handler(args: RankSuppliersArgs, _ctx: ToolContext) -> dict[str, Any]:
    ranked = score_suppliers(args.candidates)
    return {"ok": True, "rankedSuppliers": ranked}


async def draft_po_handler(args: DraftPoArgs, ctx: ToolContext) -> dict[str, Any]:
    if not ObjectId.is_valid(args.supplier_id):
        return {"ok": False, "error": "Invalid supplier_id."}
    product = await _find_product(ctx, args.product_id)
    sup = await ctx.db["suppliers"].find_one({"_id": ObjectId(args.supplier_id), "isActive": True})
    if not product or not sup:
        return {"ok": False, "error": "Product or supplier not found."}

    sp = await ctx.db["supplier_products"].find_one(
        {"supplierId": sup["_id"], "productId": product["_id"]}
    )
    unit_paise = int(sp["unitPricePaise"]) if sp else int(product["pricePaise"])
    total_paise = unit_paise * args.quantity

    return {
        "ok": True,
        "proposal": {
            "actionType": "create_purchase_order",
            "policyKey": "po_approval_required",
            "valuePaise": total_paise,
            "riskLevel": "high",
            "note": f"PO for {args.quantity}x {product['name']} from {sup['name']}",
            "poPayload": {
                "supplierId": str(sup["_id"]),
                "supplierName": sup["name"],
                "items": [
                    {
                        "productId": str(product["_id"]),
                        "sku": product["sku"],
                        "name": product["name"],
                        "quantity": args.quantity,
                        "unitPricePaise": unit_paise,
                    }
                ],
                "totalPaise": total_paise,
            },
        },
    }


async def suggest_slow_moving_price_handler(
    args: ProductLookupArgs,
    ctx: ToolContext,
) -> dict[str, Any]:
    product = await _find_product(ctx, args.sku_or_id)
    if not product:
        return {"ok": False, "error": f"Product '{args.sku_or_id}' not found."}

    hist = await get_sales_history_handler(SalesHistoryArgs(sku_or_id=args.sku_or_id, days=30), ctx)
    avg_daily = float(hist.get("averageDailyUnits", 0.0))
    current_paise = int(product["pricePaise"])
    discount_pct = 15 if avg_daily < 2.0 else 5 if avg_daily < 4.0 else 0
    suggested_paise = int(round(current_paise * (100 - discount_pct) / 100))
    return {
        "ok": True,
        "sku": product["sku"],
        "name": product["name"],
        "averageDailyUnits": avg_daily,
        "currentPricePaise": current_paise,
        "suggestedDiscountPct": discount_pct,
        "suggestedPricePaise": suggested_paise,
    }


def build_procurement_tool_registry() -> ToolRegistry:
    registry = ToolRegistry()
    registry.register(
        ToolDefinition(
            name="get_sales_history",
            description="Read daily sales units history for a product SKU or ID.",
            args_schema=SalesHistoryArgs,
            handler=get_sales_history_handler,  # type: ignore[arg-type]
        )
    )
    registry.register(
        ToolDefinition(
            name="get_stock",
            description="Get current total stock and reorder point for a product SKU or ID.",
            args_schema=ProductLookupArgs,
            handler=get_stock_handler,  # type: ignore[arg-type]
        )
    )
    registry.register(
        ToolDefinition(
            name="forecast_demand",
            description="Compute exponential smoothing demand forecast.",
            args_schema=ForecastDemandArgs,
            handler=forecast_demand_handler,  # type: ignore[arg-type]
        )
    )
    registry.register(
        ToolDefinition(
            name="compute_rop",
            description="Compute reorder point and recommended order quantity.",
            args_schema=ComputeRopArgs,
            handler=compute_rop_handler,  # type: ignore[arg-type]
        )
    )
    registry.register(
        ToolDefinition(
            name="list_suppliers",
            description="List active suppliers and unit prices for a product.",
            args_schema=ProductLookupArgs,
            handler=list_suppliers_handler,  # type: ignore[arg-type]
        )
    )
    registry.register(
        ToolDefinition(
            name="get_quote",
            description="Get a supplier quote for a product and quantity.",
            args_schema=GetQuoteArgs,
            handler=get_quote_handler,  # type: ignore[arg-type]
        )
    )
    registry.register(
        ToolDefinition(
            name="rank_suppliers",
            description="Rank supplier candidates using price, rating, and lead time.",
            args_schema=RankSuppliersArgs,
            handler=rank_suppliers_handler,  # type: ignore[arg-type]
        )
    )
    registry.register(
        ToolDefinition(
            name="draft_po",
            description="Propose a purchase order for manager approval.",
            args_schema=DraftPoArgs,
            handler=draft_po_handler,  # type: ignore[arg-type]
        )
    )
    registry.register(
        ToolDefinition(
            name="suggest_slow_moving_price",
            description="Suggest a promotional price reduction for slow-moving products.",
            args_schema=ProductLookupArgs,
            handler=suggest_slow_moving_price_handler,  # type: ignore[arg-type]
        )
    )
    return registry

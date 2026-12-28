from datetime import datetime, timedelta, timezone
from typing import Any

from bson import ObjectId
from pydantic import BaseModel, Field

from app.governance.audit import write_audit_log
from app.tools.registry import ToolContext, ToolDefinition, ToolRegistry


class OrderLookupArgs(BaseModel):
    order_id_or_number: str = Field(..., min_length=1, description="Order ObjectId or orderNumber (e.g. ORD-2026-0003)")


class ProductStockLookupArgs(BaseModel):
    sku_or_id: str = Field(..., min_length=1)


class AssignLocationArgs(BaseModel):
    order_id_or_number: str = Field(..., min_length=1)
    location_name_or_id: str = Field(default="Main Store", min_length=1)


class BookShipmentArgs(BaseModel):
    order_id_or_number: str = Field(..., min_length=1)
    courier: str = Field(default="Delhivery Local", min_length=2, max_length=60)


class TrackShipmentArgs(BaseModel):
    order_id_or_tracking: str = Field(..., min_length=1)


class ReconcileStockArgs(BaseModel):
    sku_or_id: str = Field(..., min_length=1)
    location_name_or_id: str = Field(default="Main Store", min_length=1)
    actual_quantity: int = Field(..., ge=0)


async def _find_order(ctx: ToolContext, order_id_or_number: str) -> dict[str, Any] | None:
    if ObjectId.is_valid(order_id_or_number):
        doc = await ctx.db["orders"].find_one({"_id": ObjectId(order_id_or_number)})
        if doc:
            return doc
    return await ctx.db["orders"].find_one({"orderNumber": order_id_or_number.upper().strip()})


async def _find_product(ctx: ToolContext, sku_or_id: str) -> dict[str, Any] | None:
    if ObjectId.is_valid(sku_or_id):
        doc = await ctx.db["products"].find_one({"_id": ObjectId(sku_or_id)})
        if doc:
            return doc
    return await ctx.db["products"].find_one({"sku": sku_or_id.upper().strip()})


async def _find_location(ctx: ToolContext, name_or_id: str) -> dict[str, Any] | None:
    if ObjectId.is_valid(name_or_id):
        doc = await ctx.db["stock_locations"].find_one({"_id": ObjectId(name_or_id)})
        if doc:
            return doc
    return await ctx.db["stock_locations"].find_one(
        {"name": {"$regex": f"^{name_or_id.strip()}$", "$options": "i"}}
    )


async def get_order_handler(args: OrderLookupArgs, ctx: ToolContext) -> dict[str, Any]:
    order = await _find_order(ctx, args.order_id_or_number)
    if not order:
        return {"ok": False, "error": f"Order '{args.order_id_or_number}' not found."}

    shipment = await ctx.db["shipments"].find_one({"orderId": order["_id"]})
    return {
        "ok": True,
        "orderId": str(order["_id"]),
        "orderNumber": order["orderNumber"],
        "status": order["status"],
        "channel": order.get("channel", "app"),
        "totalPaise": int(order["totalPaise"]),
        "itemCount": len(order.get("items", [])),
        "items": [
            {
                "productId": str(it["productId"]),
                "name": it["name"],
                "quantity": int(it["quantity"]),
            }
            for it in order.get("items", [])
        ],
        "shipment": {
            "courier": shipment["courier"],
            "trackingNo": shipment["trackingNo"],
            "status": shipment["status"],
        }
        if shipment
        else None,
    }


async def check_stock_by_location_handler(
    args: ProductStockLookupArgs,
    ctx: ToolContext,
) -> dict[str, Any]:
    product = await _find_product(ctx, args.sku_or_id)
    if not product:
        return {"ok": False, "error": f"Product '{args.sku_or_id}' not found."}

    locations = await ctx.db["stock_locations"].find({}).to_list(length=20)
    loc_map = {str(loc["_id"]): loc for loc in locations}
    stocks = await ctx.db["stock"].find({"productId": product["_id"]}).to_list(length=20)

    by_loc = []
    for s in stocks:
        loc = loc_map.get(str(s["locationId"]))
        by_loc.append(
            {
                "locationId": str(s["locationId"]),
                "locationName": loc["name"] if loc else "Unknown",
                "locationType": loc["type"] if loc else "unknown",
                "quantity": int(s["quantity"]),
            }
        )

    return {
        "ok": True,
        "productId": str(product["_id"]),
        "sku": product["sku"],
        "name": product["name"],
        "stockByLocation": by_loc,
    }


async def assign_location_handler(args: AssignLocationArgs, ctx: ToolContext) -> dict[str, Any]:
    order = await _find_order(ctx, args.order_id_or_number)
    if not order:
        return {"ok": False, "error": f"Order '{args.order_id_or_number}' not found."}

    location = await _find_location(ctx, args.location_name_or_id)
    if not location:
        return {"ok": False, "error": f"Location '{args.location_name_or_id}' not found."}

    now = datetime.now(timezone.utc)
    new_status = "packed" if order["status"] in ("pending", "confirmed") else order["status"]
    await ctx.db["orders"].update_one(
        {"_id": order["_id"]},
        {
            "$set": {
                "fulfilmentLocationId": location["_id"],
                "status": new_status,
                "updatedAt": now,
            }
        },
    )
    return {
        "ok": True,
        "orderId": str(order["_id"]),
        "orderNumber": order["orderNumber"],
        "assignedLocation": location["name"],
        "status": new_status,
    }


async def book_shipment_handler(args: BookShipmentArgs, ctx: ToolContext) -> dict[str, Any]:
    order = await _find_order(ctx, args.order_id_or_number)
    if not order:
        return {"ok": False, "error": f"Order '{args.order_id_or_number}' not found."}

    now = datetime.now(timezone.utc)
    eta = now + timedelta(days=2)
    existing = await ctx.db["shipments"].find_one({"orderId": order["_id"]})
    if existing:
        await ctx.db["shipments"].update_one(
            {"_id": existing["_id"]},
            {"$set": {"courier": args.courier, "status": "in_transit", "eta": eta, "updatedAt": now}},
        )
        tracking_no = existing["trackingNo"]
    else:
        tracking_no = f"TRK-{str(order['_id'])[-6:].upper()}"
        await ctx.db["shipments"].insert_one(
            {
                "orderId": order["_id"],
                "courier": args.courier,
                "trackingNo": tracking_no,
                "status": "in_transit",
                "eta": eta,
                "createdAt": now,
                "updatedAt": now,
            }
        )

    await ctx.db["orders"].update_one(
        {"_id": order["_id"]},
        {"$set": {"status": "shipped", "updatedAt": now}},
    )
    return {
        "ok": True,
        "orderNumber": order["orderNumber"],
        "courier": args.courier,
        "trackingNo": tracking_no,
        "shipmentStatus": "in_transit",
        "eta": eta.isoformat(),
    }


async def track_shipment_handler(args: TrackShipmentArgs, ctx: ToolContext) -> dict[str, Any]:
    order = await _find_order(ctx, args.order_id_or_tracking)
    shipment = None
    if order:
        shipment = await ctx.db["shipments"].find_one({"orderId": order["_id"]})
    if not shipment:
        shipment = await ctx.db["shipments"].find_one(
            {"trackingNo": args.order_id_or_tracking.upper().strip()}
        )
    if not shipment:
        return {"ok": False, "error": f"Shipment for '{args.order_id_or_tracking}' not found."}

    return {
        "ok": True,
        "trackingNo": shipment["trackingNo"],
        "courier": shipment["courier"],
        "status": shipment["status"],
        "eta": shipment["eta"].isoformat() if hasattr(shipment["eta"], "isoformat") else str(shipment["eta"]),
    }


async def reconcile_stock_handler(args: ReconcileStockArgs, ctx: ToolContext) -> dict[str, Any]:
    product = await _find_product(ctx, args.sku_or_id)
    location = await _find_location(ctx, args.location_name_or_id)
    if not product or not location:
        return {"ok": False, "error": "Product or location not found."}

    now = datetime.now(timezone.utc)
    existing = await ctx.db["stock"].find_one(
        {"productId": product["_id"], "locationId": location["_id"]}
    )
    old_qty = int(existing["quantity"]) if existing else 0

    await ctx.db["stock"].update_one(
        {"productId": product["_id"], "locationId": location["_id"]},
        {"$set": {"quantity": args.actual_quantity, "updatedAt": now}},
        upsert=True,
    )
    await write_audit_log(
        ctx.db,
        task_id=ctx.task_id,
        actor_id=ctx.user_id,
        agent="fulfilment",
        action="stock_reconciled",
        input_data={"sku": product["sku"], "location": location["name"], "oldQuantity": old_qty},
        output_data={"newQuantity": args.actual_quantity},
    )
    return {
        "ok": True,
        "sku": product["sku"],
        "location": location["name"],
        "oldQuantity": old_qty,
        "newQuantity": args.actual_quantity,
    }


async def split_shipment_handler(args: OrderLookupArgs, ctx: ToolContext) -> dict[str, Any]:
    order = await _find_order(ctx, args.order_id_or_number)
    if not order:
        return {"ok": False, "error": f"Order '{args.order_id_or_number}' not found."}

    locations = await ctx.db["stock_locations"].find({}).to_list(length=20)
    loc_map = {str(loc["_id"]): loc["name"] for loc in locations}

    allocations: list[dict[str, Any]] = []
    for item in order.get("items", []):
        stocks = await ctx.db["stock"].find({"productId": item["productId"]}).sort("quantity", -1).to_list(length=10)
        remaining = int(item["quantity"])
        for s in stocks:
            if remaining <= 0:
                break
            avail = int(s["quantity"])
            if avail <= 0:
                continue
            take = min(remaining, avail)
            allocations.append(
                {
                    "productName": item["name"],
                    "locationName": loc_map.get(str(s["locationId"]), "Unknown"),
                    "quantity": take,
                }
            )
            remaining -= take

    unique_locs = {a["locationName"] for a in allocations}
    return {
        "ok": True,
        "orderNumber": order["orderNumber"],
        "requiresSplit": len(unique_locs) > 1,
        "allocations": allocations,
    }


def build_fulfilment_tool_registry() -> ToolRegistry:
    registry = ToolRegistry()
    registry.register(
        ToolDefinition(
            name="get_order",
            description="Get order details, items, and current shipment by order number or ID.",
            args_schema=OrderLookupArgs,
            handler=get_order_handler,  # type: ignore[arg-type]
        )
    )
    registry.register(
        ToolDefinition(
            name="check_stock_by_location",
            description="Check stock quantities across Main Store and Warehouse for a product.",
            args_schema=ProductStockLookupArgs,
            handler=check_stock_by_location_handler,  # type: ignore[arg-type]
        )
    )
    registry.register(
        ToolDefinition(
            name="assign_location",
            description="Assign a fulfilment location to an order.",
            args_schema=AssignLocationArgs,
            handler=assign_location_handler,  # type: ignore[arg-type]
        )
    )
    registry.register(
        ToolDefinition(
            name="book_shipment",
            description="Book a courier shipment for an order and mark it shipped.",
            args_schema=BookShipmentArgs,
            handler=book_shipment_handler,  # type: ignore[arg-type]
        )
    )
    registry.register(
        ToolDefinition(
            name="track_shipment",
            description="Track shipment status and ETA by order number or tracking number.",
            args_schema=TrackShipmentArgs,
            handler=track_shipment_handler,  # type: ignore[arg-type]
        )
    )
    registry.register(
        ToolDefinition(
            name="reconcile_stock",
            description="Reconcile physical stock quantity for a product at a location.",
            args_schema=ReconcileStockArgs,
            handler=reconcile_stock_handler,  # type: ignore[arg-type]
        )
    )
    registry.register(
        ToolDefinition(
            name="split_shipment",
            description="Plan split-shipment allocations across Main Store and Warehouse.",
            args_schema=OrderLookupArgs,
            handler=split_shipment_handler,  # type: ignore[arg-type]
        )
    )
    return registry

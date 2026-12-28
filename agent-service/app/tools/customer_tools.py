from datetime import datetime, timedelta, timezone
from typing import Any

from bson import ObjectId
from pydantic import BaseModel, Field

from app.tools.registry import ToolContext, ToolDefinition, ToolRegistry


class KnowledgeQueryArgs(BaseModel):
    query: str = Field(..., min_length=2, max_length=300)


class CustomerOrderArgs(BaseModel):
    order_id_or_number: str = Field(..., min_length=1)


class CreateReturnArgs(BaseModel):
    order_id_or_number: str = Field(..., min_length=1)
    reason: str = Field(..., min_length=4, max_length=300)


class RecommendProductsArgs(BaseModel):
    query: str = Field(default="", max_length=100)
    category: str = Field(default="", max_length=100)


async def _find_customer_order(ctx: ToolContext, order_id_or_number: str) -> dict[str, Any] | None:
    query: dict[str, Any] = (
        {"_id": ObjectId(order_id_or_number)}
        if ObjectId.is_valid(order_id_or_number)
        else {"orderNumber": order_id_or_number.upper().strip()}
    )
    # Customers can ONLY access their own orders (user_id comes strictly from authenticated session)
    if ctx.role == "customer":
        query["customerId"] = ObjectId(ctx.user_id)
    return await ctx.db["orders"].find_one(query)


async def search_knowledge_handler(args: KnowledgeQueryArgs, ctx: ToolContext) -> dict[str, Any]:
    chunks = await ctx.db["knowledge_chunks"].find({}).to_list(length=50)
    if not chunks:
        return {"ok": True, "matches": [], "message": "No store knowledge articles found."}

    q_tokens = set(args.query.lower().split())
    scored: list[tuple[int, dict[str, Any]]] = []
    for c in chunks:
        haystack = f"{c.get('title', '')} {c.get('text', '')}".lower()
        score = sum(1 for tok in q_tokens if tok in haystack)
        scored.append((score, c))

    scored.sort(key=lambda pair: pair[0], reverse=True)
    top = [
        {
            "source": c.get("source", ""),
            "title": c.get("title", ""),
            "text": c.get("text", ""),
            "score": s,
        }
        for s, c in scored[:3]
    ]
    return {"ok": True, "matches": top}


async def get_order_status_handler(args: CustomerOrderArgs, ctx: ToolContext) -> dict[str, Any]:
    order = await _find_customer_order(ctx, args.order_id_or_number)
    if not order:
        return {"ok": False, "error": f"Order '{args.order_id_or_number}' not found."}

    shipment = await ctx.db["shipments"].find_one({"orderId": order["_id"]})
    return {
        "ok": True,
        "orderNumber": order["orderNumber"],
        "status": order["status"],
        "totalPaise": int(order["totalPaise"]),
        "shipment": {
            "courier": shipment["courier"],
            "trackingNo": shipment["trackingNo"],
            "status": shipment["status"],
        }
        if shipment
        else None,
    }


async def check_return_eligibility_handler(
    args: CustomerOrderArgs,
    ctx: ToolContext,
) -> dict[str, Any]:
    order = await _find_customer_order(ctx, args.order_id_or_number)
    if not order:
        return {"ok": False, "error": f"Order '{args.order_id_or_number}' not found."}

    if order["status"] != "delivered":
        return {
            "ok": True,
            "eligible": False,
            "reason": f"Order status is '{order['status']}'. Only delivered orders can be returned.",
        }

    created_at = order.get("createdAt") or datetime.now(timezone.utc)
    if created_at.tzinfo is None:
        created_at = created_at.replace(tzinfo=timezone.utc)
    age_days = (datetime.now(timezone.utc) - created_at).days
    eligible = age_days <= 7
    return {
        "ok": True,
        "eligible": eligible,
        "orderNumber": order["orderNumber"],
        "totalPaise": int(order["totalPaise"]),
        "ageDays": age_days,
        "reason": "Eligible within 7-day return window." if eligible else "7-day return window expired.",
    }


async def create_return_handler(args: CreateReturnArgs, ctx: ToolContext) -> dict[str, Any]:
    order = await _find_customer_order(ctx, args.order_id_or_number)
    if not order:
        return {"ok": False, "error": f"Order '{args.order_id_or_number}' not found."}
    if order["status"] != "delivered":
        return {"ok": False, "error": "Only delivered orders can be returned."}

    now = datetime.now(timezone.utc)
    res = await ctx.db["returns"].insert_one(
        {
            "orderId": order["_id"],
            "customerId": ObjectId(ctx.user_id),
            "reason": args.reason,
            "refundPaise": int(order["totalPaise"]),
            "status": "requested",
            "createdAt": now,
            "updatedAt": now,
        }
    )
    return {
        "ok": True,
        "returnId": str(res.inserted_id),
        "orderNumber": order["orderNumber"],
        "refundPaise": int(order["totalPaise"]),
        "status": "requested",
    }


async def initiate_refund_handler(args: CreateReturnArgs, ctx: ToolContext) -> dict[str, Any]:
    order = await _find_customer_order(ctx, args.order_id_or_number)
    if not order:
        return {"ok": False, "error": f"Order '{args.order_id_or_number}' not found."}
    if order["status"] != "delivered":
        return {"ok": False, "error": "Only delivered orders can be refunded."}

    refund_paise = int(order["totalPaise"])
    return {
        "ok": True,
        "proposal": {
            "actionType": "process_refund",
            "policyKey": "refund_limit_paise",
            "valuePaise": refund_paise,
            "riskLevel": "low",
            "note": f"Refund for {order['orderNumber']}: {args.reason}",
            "refundPayload": {
                "orderId": str(order["_id"]),
                "orderNumber": order["orderNumber"],
                "reason": args.reason,
                "refundPaise": refund_paise,
            },
        },
    }


async def recommend_products_handler(
    args: RecommendProductsArgs,
    ctx: ToolContext,
) -> dict[str, Any]:
    query: dict[str, Any] = {"isActive": True}
    if args.category.strip():
        query["category"] = {"$regex": args.category.strip(), "$options": "i"}
    if args.query.strip():
        query["name"] = {"$regex": args.query.strip(), "$options": "i"}

    products = await ctx.db["products"].find(query).limit(5).to_list(length=5)
    return {
        "ok": True,
        "recommendations": [
            {
                "id": str(p["_id"]),
                "sku": p["sku"],
                "name": p["name"],
                "category": p["category"],
                "pricePaise": int(p["pricePaise"]),
            }
            for p in products
        ],
    }


def build_customer_tool_registry() -> ToolRegistry:
    registry = ToolRegistry()
    registry.register(
        ToolDefinition(
            name="search_knowledge",
            description="Search store return policy and FAQ knowledge chunks.",
            args_schema=KnowledgeQueryArgs,
            handler=search_knowledge_handler,  # type: ignore[arg-type]
        )
    )
    registry.register(
        ToolDefinition(
            name="get_order_status",
            description="Get status and tracking for the authenticated customer's order.",
            args_schema=CustomerOrderArgs,
            handler=get_order_status_handler,  # type: ignore[arg-type]
        )
    )
    registry.register(
        ToolDefinition(
            name="check_return_eligibility",
            description="Check if an order is eligible for return.",
            args_schema=CustomerOrderArgs,
            handler=check_return_eligibility_handler,  # type: ignore[arg-type]
        )
    )
    registry.register(
        ToolDefinition(
            name="create_return",
            description="Create a return request for a delivered order.",
            args_schema=CreateReturnArgs,
            handler=create_return_handler,  # type: ignore[arg-type]
        )
    )
    registry.register(
        ToolDefinition(
            name="initiate_refund",
            description="Propose a refund for a delivered order (passes through refund_limit_paise policy).",
            args_schema=CreateReturnArgs,
            handler=initiate_refund_handler,  # type: ignore[arg-type]
        )
    )
    registry.register(
        ToolDefinition(
            name="recommend_products",
            description="Recommend active store products by category or search query.",
            args_schema=RecommendProductsArgs,
            handler=recommend_products_handler,  # type: ignore[arg-type]
        )
    )
    return registry

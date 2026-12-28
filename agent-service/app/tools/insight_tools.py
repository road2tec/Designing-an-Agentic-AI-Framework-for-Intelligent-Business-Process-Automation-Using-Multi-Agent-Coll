from datetime import datetime, timedelta, timezone
from typing import Any, Literal

from pydantic import BaseModel, Field

from app.tools.registry import ToolContext, ToolDefinition, ToolRegistry


def compute_sales_anomaly_zscore(
    previous_30_days: list[float | int],
    target_value: float | int,
    *,
    threshold: float = 2.5,
) -> dict[str, Any]:
    """
    Sales anomaly formula: z = (x - mean) / std over previous 30 days.
    Flag if |z| > 2.5. Handles std = 0 cleanly.
    """
    if not previous_30_days:
        return {"mean": 0.0, "std": 0.0, "zScore": 0.0, "isAnomaly": False}

    vals = [float(v) for v in previous_30_days]
    mean = sum(vals) / len(vals)
    variance = sum((v - mean) ** 2 for v in vals) / len(vals)
    std = variance**0.5

    if std == 0.0:
        return {
            "mean": round(mean, 2),
            "std": 0.0,
            "zScore": 0.0,
            "isAnomaly": False,
        }

    z = (float(target_value) - mean) / std
    return {
        "mean": round(mean, 2),
        "std": round(std, 2),
        "zScore": round(z, 3),
        "isAnomaly": abs(z) > threshold,
    }


class DaysArgs(BaseModel):
    days: int = Field(default=30, ge=1, le=90)


class BreakdownArgs(BaseModel):
    dimension: Literal["category", "channel"] = "category"
    days: int = Field(default=30, ge=1, le=90)


class ImpactArgs(BaseModel):
    scenario: str = Field(..., min_length=2, max_length=200)
    pct_change: float = Field(..., ge=-100.0, le=500.0)


async def get_daily_sales_handler(args: DaysArgs, ctx: ToolContext) -> dict[str, Any]:
    since = datetime.now(timezone.utc) - timedelta(days=args.days)
    pipeline = [
        {"$match": {"date": {"$gte": since}}},
        {
            "$group": {
                "_id": "$date",
                "totalRevenuePaise": {"$sum": "$revenuePaise"},
                "totalUnits": {"$sum": "$unitsSold"},
            }
        },
        {"$sort": {"_id": 1}},
    ]
    rows = await ctx.db["sales_daily"].aggregate(pipeline).to_list(length=args.days + 5)
    total_rev = sum(int(r["totalRevenuePaise"]) for r in rows)
    return {
        "ok": True,
        "days": len(rows),
        "totalRevenuePaise": total_rev,
        "dailySeries": [
            {
                "date": r["_id"].isoformat() if hasattr(r["_id"], "isoformat") else str(r["_id"]),
                "revenuePaise": int(r["totalRevenuePaise"]),
                "unitsSold": int(r["totalUnits"]),
            }
            for r in rows[-7:]
        ],
    }


async def get_expenses_handler(args: DaysArgs, ctx: ToolContext) -> dict[str, Any]:
    since = datetime.now(timezone.utc) - timedelta(days=args.days)
    pipeline = [
        {"$match": {"date": {"$gte": since}}},
        {
            "$group": {
                "_id": "$category",
                "totalAmountPaise": {"$sum": "$amountPaise"},
            }
        },
        {"$sort": {"totalAmountPaise": -1}},
    ]
    rows = await ctx.db["expenses"].aggregate(pipeline).to_list(length=20)
    total = sum(int(r["totalAmountPaise"]) for r in rows)
    return {
        "ok": True,
        "totalExpensesPaise": total,
        "byCategory": [
            {"category": r["_id"], "amountPaise": int(r["totalAmountPaise"])} for r in rows
        ],
    }


async def detect_anomaly_handler(args: DaysArgs, ctx: ToolContext) -> dict[str, Any]:
    since = datetime.now(timezone.utc) - timedelta(days=args.days + 2)
    pipeline = [
        {"$match": {"date": {"$gte": since}}},
        {"$group": {"_id": "$date", "totalRevenuePaise": {"$sum": "$revenuePaise"}}},
        {"$sort": {"_id": 1}},
    ]
    rows = await ctx.db["sales_daily"].aggregate(pipeline).to_list(length=args.days + 5)
    if len(rows) < 2:
        return {"ok": True, "isAnomaly": False, "zScore": 0.0, "message": "Not enough daily sales history."}

    latest = rows[-1]
    prev = [int(r["totalRevenuePaise"]) for r in rows[:-1][-30:]]
    result = compute_sales_anomaly_zscore(prev, int(latest["totalRevenuePaise"]))
    return {
        "ok": True,
        "date": latest["_id"].isoformat() if hasattr(latest["_id"], "isoformat") else str(latest["_id"]),
        "revenuePaise": int(latest["totalRevenuePaise"]),
        **result,
    }


async def breakdown_by_handler(args: BreakdownArgs, ctx: ToolContext) -> dict[str, Any]:
    since = datetime.now(timezone.utc) - timedelta(days=args.days)
    if args.dimension == "channel":
        pipeline = [
            {"$match": {"createdAt": {"$gte": since}}},
            {"$group": {"_id": "$channel", "revenuePaise": {"$sum": "$totalPaise"}, "count": {"$sum": 1}}},
            {"$sort": {"revenuePaise": -1}},
        ]
        rows = await ctx.db["orders"].aggregate(pipeline).to_list(length=10)
        return {
            "ok": True,
            "dimension": "channel",
            "breakdown": [
                {"key": r["_id"], "revenuePaise": int(r["revenuePaise"]), "orders": int(r["count"])}
                for r in rows
            ],
        }

    pipeline = [
        {"$match": {"date": {"$gte": since}}},
        {
            "$lookup": {
                "from": "products",
                "localField": "productId",
                "foreignField": "_id",
                "as": "product",
            }
        },
        {"$unwind": "$product"},
        {
            "$group": {
                "_id": "$product.category",
                "revenuePaise": {"$sum": "$revenuePaise"},
                "unitsSold": {"$sum": "$unitsSold"},
            }
        },
        {"$sort": {"revenuePaise": -1}},
    ]
    rows = await ctx.db["sales_daily"].aggregate(pipeline).to_list(length=20)
    return {
        "ok": True,
        "dimension": "category",
        "breakdown": [
            {"key": r["_id"], "revenuePaise": int(r["revenuePaise"]), "unitsSold": int(r["unitsSold"])}
            for r in rows
        ],
    }


async def estimate_impact_handler(args: ImpactArgs, ctx: ToolContext) -> dict[str, Any]:
    sales = await get_daily_sales_handler(DaysArgs(days=30), ctx)
    base_rev = int(sales["totalRevenuePaise"])
    delta_paise = int(round(base_rev * (args.pct_change / 100.0)))
    return {
        "ok": True,
        "scenario": args.scenario,
        "baseline30dRevenuePaise": base_rev,
        "estimatedDeltaPaise": delta_paise,
        "projected30dRevenuePaise": base_rev + delta_paise,
    }


def build_insight_tool_registry() -> ToolRegistry:
    registry = ToolRegistry()
    registry.register(
        ToolDefinition(
            name="get_daily_sales",
            description="Get aggregated daily sales revenue and units.",
            args_schema=DaysArgs,
            handler=get_daily_sales_handler,  # type: ignore[arg-type]
        )
    )
    registry.register(
        ToolDefinition(
            name="get_expenses",
            description="Get store expenses grouped by category.",
            args_schema=DaysArgs,
            handler=get_expenses_handler,  # type: ignore[arg-type]
        )
    )
    registry.register(
        ToolDefinition(
            name="detect_anomaly",
            description="Detect sales drop/spike anomaly using 30-day z-score.",
            args_schema=DaysArgs,
            handler=detect_anomaly_handler,  # type: ignore[arg-type]
        )
    )
    registry.register(
        ToolDefinition(
            name="breakdown_by",
            description="Break down revenue by category or order channel.",
            args_schema=BreakdownArgs,
            handler=breakdown_by_handler,  # type: ignore[arg-type]
        )
    )
    registry.register(
        ToolDefinition(
            name="estimate_impact",
            description="Estimate 30-day revenue impact for a percentage change scenario.",
            args_schema=ImpactArgs,
            handler=estimate_impact_handler,  # type: ignore[arg-type]
        )
    )
    return registry

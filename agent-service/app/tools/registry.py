from dataclasses import dataclass
from typing import Any, Awaitable, Callable

from motor.motor_asyncio import AsyncIOMotorDatabase
from pydantic import BaseModel, Field, ValidationError


@dataclass(frozen=True)
class ToolContext:
    user_id: str
    role: str
    task_id: str
    db: AsyncIOMotorDatabase  # type: ignore[type-arg]


@dataclass(frozen=True)
class ToolDefinition:
    name: str
    description: str
    args_schema: type[BaseModel]
    handler: Callable[[BaseModel, ToolContext], Awaitable[dict[str, Any]]]


class ToolRegistry:
    def __init__(self) -> None:
        self._tools: dict[str, ToolDefinition] = {}

    def register(self, tool: ToolDefinition) -> None:
        self._tools[tool.name] = tool

    def has_tool(self, name: str) -> bool:
        return name in self._tools

    def list_descriptions(self) -> list[dict[str, str]]:
        return [{"name": t.name, "description": t.description} for t in self._tools.values()]

    async def invoke(
        self,
        name: str,
        raw_args: dict[str, Any],
        ctx: ToolContext,
    ) -> dict[str, Any]:
        tool = self._tools.get(name)
        if not tool:
            return {
                "ok": False,
                "error": f"Unknown tool '{name}'. Only registered tools are allowed.",
            }
        try:
            validated = tool.args_schema.model_validate(raw_args)
        except ValidationError as exc:
            return {
                "ok": False,
                "error": f"Invalid arguments for '{name}': {exc.errors()}",
            }
        return await tool.handler(validated, ctx)


class EmptyArgs(BaseModel):
    pass


class ProposeTestActionArgs(BaseModel):
    value_paise: int = Field(..., gt=0, description="Monetary value in integer paise")
    note: str = Field(default="System check test action", min_length=1, max_length=200)


async def get_store_summary_handler(_args: EmptyArgs, ctx: ToolContext) -> dict[str, Any]:
    product_count = await ctx.db["products"].count_documents({"isActive": True})
    pipeline = [
        {"$match": {"isActive": True}},
        {
            "$lookup": {
                "from": "stock",
                "localField": "_id",
                "foreignField": "productId",
                "as": "stocks",
            }
        },
        {"$addFields": {"totalStock": {"$sum": "$stocks.quantity"}}},
        {"$match": {"$expr": {"$lte": ["$totalStock", "$reorderPoint"]}}},
        {"$count": "count"},
    ]
    agg = await ctx.db["products"].aggregate(pipeline).to_list(length=1)
    low_stock_count = int(agg[0]["count"]) if agg else 0
    return {
        "ok": True,
        "productCount": product_count,
        "lowStockCount": low_stock_count,
    }


async def propose_test_action_handler(
    args: ProposeTestActionArgs,
    _ctx: ToolContext,
) -> dict[str, Any]:
    return {
        "ok": True,
        "proposal": {
            "actionType": "test_notification_action",
            "policyKey": "test_action_limit",
            "valuePaise": args.value_paise,
            "riskLevel": "low",
            "note": args.note,
        },
    }


def build_system_check_tool_registry() -> ToolRegistry:
    registry = ToolRegistry()
    registry.register(
        ToolDefinition(
            name="get_store_summary",
            description="Get real active product count and low-stock count from MongoDB.",
            args_schema=EmptyArgs,
            handler=get_store_summary_handler,  # type: ignore[arg-type]
        )
    )
    registry.register(
        ToolDefinition(
            name="propose_test_action",
            description="Propose a harmless test action with value_paise that creates one notification.",
            args_schema=ProposeTestActionArgs,
            handler=propose_test_action_handler,  # type: ignore[arg-type]
        )
    )
    return registry

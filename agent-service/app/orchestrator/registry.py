from dataclasses import dataclass, field
from typing import Literal


@dataclass(frozen=True)
class AgentRegistryEntry:
    id: str
    name: str
    description: str
    colour_key: str
    capabilities: list[str]
    allowed_roles: list[str]
    status: Literal["active", "planned"]
    role_prompt: str = field(default="")


def build_agent_registry(environment: str) -> dict[str, AgentRegistryEntry]:
    entries: list[AgentRegistryEntry] = [
        AgentRegistryEntry(
            id="procurement",
            name="Merchandising & Procurement",
            description="Demand forecasting, reorder points, supplier ranking, and purchase order drafts.",
            colour_key="procurement",
            capabilities=["forecast_demand", "compute_rop", "rank_suppliers", "draft_po"],
            allowed_roles=["staff", "manager", "owner"],
            status="active",
            role_prompt=(
                "Merchandising procurement inventory stock forecast demand reorder point "
                "supplier quote purchase order slow moving items"
            ),
        ),
        AgentRegistryEntry(
            id="fulfilment",
            name="Supply Chain & Fulfilment",
            description="Order location assignment, shipment booking, tracking, and stock reconciliation.",
            colour_key="fulfilment",
            capabilities=["assign_location", "book_shipment", "track_shipment", "reconcile_stock"],
            allowed_roles=["staff", "manager", "owner"],
            status="planned",
            role_prompt=(
                "Supply chain fulfilment order delivery warehouse store location "
                "courier book shipment track shipment split shipment reconcile stock"
            ),
        ),
        AgentRegistryEntry(
            id="customer",
            name="Customer Experience",
            description="Store policy Q&A, order status, return eligibility, refunds, and product advice.",
            colour_key="customer",
            capabilities=["search_knowledge", "get_order_status", "create_return", "initiate_refund"],
            allowed_roles=["customer", "staff", "manager", "owner"],
            status="planned",
            role_prompt=(
                "Customer experience support policy faq order status return eligibility "
                "create return initiate refund recommend products"
            ),
        ),
        AgentRegistryEntry(
            id="insight",
            name="Business Decision Intelligence",
            description="Daily sales analysis, expense breakdowns, anomaly detection, and impact estimates.",
            colour_key="insight",
            capabilities=["get_daily_sales", "detect_anomaly", "breakdown_by", "estimate_impact"],
            allowed_roles=["manager", "owner"],
            status="planned",
            role_prompt=(
                "Business decision intelligence daily sales expenses revenue loss "
                "anomaly detection z-score breakdown impact analysis"
            ),
        ),
    ]

    if environment != "production":
        entries.append(
            AgentRegistryEntry(
                id="system_check",
                name="System Check Agent",
                description="Development agent for verifying store data reads, policy limits, and approvals.",
                colour_key="procurement",
                capabilities=["get_store_summary", "propose_test_action"],
                allowed_roles=["staff", "manager", "owner"],
                status="active",
                role_prompt=(
                    "System check store summary product count low stock count "
                    "run a test action of Rs rupees verification"
                ),
            )
        )

    return {entry.id: entry for entry in entries}

from dataclasses import dataclass
from typing import Any

from motor.motor_asyncio import AsyncIOMotorDatabase


@dataclass(frozen=True)
class PolicyDecision:
    requires_approval: bool
    reason: str
    limit_paise: int | None


async def evaluate_action_policy(
    db: AsyncIOMotorDatabase,  # type: ignore[type-arg]
    *,
    policy_key: str,
    value_paise: int,
    risk_level: str = "low",
) -> PolicyDecision:
    """
    Evaluate whether an action needs manager approval.
    - Missing or invalid policy -> ALWAYS require approval.
    - High risk -> ALWAYS require approval.
    - value_paise > limit -> require approval.
    - value_paise <= limit -> execute directly.
    """
    if risk_level == "high":
        return PolicyDecision(
            requires_approval=True,
            reason="High-risk actions always require manager approval.",
            limit_paise=None,
        )

    policy_doc: dict[str, Any] | None = await db["policies"].find_one({"key": policy_key})
    if not policy_doc or "value" not in policy_doc:
        return PolicyDecision(
            requires_approval=True,
            reason=f"Policy '{policy_key}' is missing; defaulting to manager approval.",
            limit_paise=None,
        )

    raw_limit = policy_doc["value"]
    if isinstance(raw_limit, bool):
        if raw_limit:
            return PolicyDecision(
                requires_approval=True,
                reason=f"Policy '{policy_key}' requires manager approval.",
                limit_paise=None,
            )
        return PolicyDecision(
            requires_approval=False,
            reason=f"Policy '{policy_key}' allows direct execution.",
            limit_paise=None,
        )

    if not isinstance(raw_limit, int) or raw_limit < 0:
        return PolicyDecision(
            requires_approval=True,
            reason=f"Policy '{policy_key}' is invalid; defaulting to manager approval.",
            limit_paise=None,
        )

    if value_paise > raw_limit:
        return PolicyDecision(
            requires_approval=True,
            reason=(
                f"Value Rs. {value_paise / 100:.2f} exceeds policy limit "
                f"Rs. {raw_limit / 100:.2f}."
            ),
            limit_paise=raw_limit,
        )

    return PolicyDecision(
        requires_approval=False,
        reason=(
            f"Value Rs. {value_paise / 100:.2f} is within policy limit "
            f"Rs. {raw_limit / 100:.2f}."
        ),
        limit_paise=raw_limit,
    )

from datetime import datetime, timezone
from typing import Any

from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.utils.pii import mask_data_pii


async def write_audit_log(
    db: AsyncIOMotorDatabase,  # type: ignore[type-arg]
    *,
    task_id: str | None,
    actor_id: str | None,
    agent: str,
    action: str,
    input_data: dict[str, Any],
    output_data: dict[str, Any],
) -> None:
    """Append an immutable audit log record with PII masked."""
    doc: dict[str, Any] = {
        "taskId": ObjectId(task_id) if task_id else None,
        "actorId": ObjectId(actor_id) if actor_id else None,
        "agent": agent,
        "action": action,
        "input": mask_data_pii(input_data),
        "output": mask_data_pii(output_data),
        "timestamp": datetime.now(timezone.utc),
    }
    await db["audit_logs"].insert_one(doc)

from datetime import datetime, timezone
from typing import Any

from motor.motor_asyncio import AsyncIOMotorDatabase


async def save_task_context(
    db: AsyncIOMotorDatabase,  # type: ignore[type-arg]
    task_id: str,
    context: dict[str, Any],
) -> None:
    await db["task_contexts"].update_one(
        {"taskId": task_id},
        {"$set": {"context": context, "updatedAt": datetime.now(timezone.utc)}},
        upsert=True,
    )


async def get_task_context(
    db: AsyncIOMotorDatabase,  # type: ignore[type-arg]
    task_id: str,
) -> dict[str, Any] | None:
    doc = await db["task_contexts"].find_one({"taskId": task_id})
    if not doc:
        return None
    return doc.get("context")  # type: ignore[no-any-return]

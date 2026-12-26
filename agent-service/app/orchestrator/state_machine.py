from datetime import datetime, timezone
from enum import Enum
from typing import Any

from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo import ReturnDocument


class TaskState(str, Enum):
    RECEIVED = "RECEIVED"
    ROUTED = "ROUTED"
    REASONING = "REASONING"
    AWAITING_APPROVAL = "AWAITING_APPROVAL"
    EXECUTING = "EXECUTING"
    COMPLETED = "COMPLETED"
    REJECTED = "REJECTED"
    FAILED = "FAILED"


ALLOWED_TRANSITIONS: dict[TaskState, set[TaskState]] = {
    TaskState.RECEIVED: {TaskState.ROUTED, TaskState.FAILED},
    TaskState.ROUTED: {TaskState.REASONING, TaskState.FAILED},
    TaskState.REASONING: {
        TaskState.AWAITING_APPROVAL,
        TaskState.EXECUTING,
        TaskState.COMPLETED,
        TaskState.FAILED,
    },
    TaskState.AWAITING_APPROVAL: {
        TaskState.EXECUTING,
        TaskState.REJECTED,
        TaskState.FAILED,
    },
    TaskState.EXECUTING: {TaskState.COMPLETED, TaskState.FAILED},
    TaskState.COMPLETED: set(),
    TaskState.REJECTED: set(),
    TaskState.FAILED: set(),
}


class InvalidStateTransitionError(Exception):
    def __init__(self, current: str, target: str) -> None:
        super().__init__(f"Invalid task state transition: {current} -> {target}")
        self.current = current
        self.target = target


def validate_transition(current: TaskState, target: TaskState) -> None:
    if target not in ALLOWED_TRANSITIONS.get(current, set()):
        raise InvalidStateTransitionError(current.value, target.value)


async def transition_task_status(
    db: AsyncIOMotorDatabase,  # type: ignore[type-arg]
    task_id: str,
    target: TaskState,
    extra_updates: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Validate and atomically apply a task state transition in MongoDB."""
    oid = ObjectId(task_id)
    doc = await db["agent_tasks"].find_one({"_id": oid})
    if not doc:
        raise ValueError(f"Task {task_id} not found")

    current = TaskState(doc["status"])
    validate_transition(current, target)

    update_fields: dict[str, Any] = {
        "status": target.value,
        "updatedAt": datetime.now(timezone.utc),
    }
    if extra_updates:
        update_fields.update(extra_updates)

    updated = await db["agent_tasks"].find_one_and_update(
        {"_id": oid, "status": current.value},
        {"$set": update_fields},
        return_document=ReturnDocument.AFTER,
    )
    if not updated:
        raise InvalidStateTransitionError(current.value, target.value)
    return updated

from datetime import datetime, timezone
from typing import Any

import httpx
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo import ReturnDocument

from app.config import get_settings


async def _post_gateway_event(payload: dict[str, Any]) -> None:
    """Forward real-time Socket.IO event to api-gateway over internal HTTP (best-effort)."""
    try:
        settings = get_settings()
        async with httpx.AsyncClient(timeout=2.0) as client:
            await client.post(
                f"{settings.API_GATEWAY_URL.rstrip('/')}/internal/socket-events",
                headers={"X-Internal-Service-Key": settings.INTERNAL_SERVICE_KEY},
                json=payload,
            )
    except Exception:
        # Best-effort: task_events in MongoDB remain the source of truth for catch-up
        pass


async def emit_task_event(
    db: AsyncIOMotorDatabase,  # type: ignore[type-arg]
    _unused: Any = None,
    *,
    task_id: str,
    user_id: str,
    event_type: str,
    status: str,
    summary: str,
    node: str | None = None,
    agent_id: str | None = None,
    data: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Persist an ordered task_event with atomic sequence number and notify gateway."""
    oid = ObjectId(task_id)
    counter_doc = await db["agent_tasks"].find_one_and_update(
        {"_id": oid},
        {"$inc": {"lastEventSequence": 1}},
        return_document=ReturnDocument.AFTER,
    )
    sequence = (
        int(counter_doc["lastEventSequence"])
        if counter_doc and "lastEventSequence" in counter_doc
        else 1
    )
    now = datetime.now(timezone.utc)

    event_doc: dict[str, Any] = {
        "taskId": oid,
        "userId": ObjectId(user_id),
        "sequence": sequence,
        "type": event_type,
        "status": status,
        "node": node,
        "agentId": agent_id,
        "summary": summary,
        "data": data or {},
        "timestamp": now,
    }
    res = await db["task_events"].insert_one(event_doc)

    serialized = {
        "id": str(res.inserted_id),
        "taskId": task_id,
        "userId": user_id,
        "sequence": sequence,
        "type": event_type,
        "status": status,
        "node": node,
        "agentId": agent_id,
        "summary": summary,
        "data": data or {},
        "timestamp": now.isoformat(),
    }

    await _post_gateway_event(
        {
            "channel": "task:event",
            "userId": user_id,
            "payload": serialized,
        }
    )
    return serialized


async def publish_task_updated(
    _unused: Any = None,
    *,
    task_id: str,
    user_id: str,
    status: str,
    agent: str | None = None,
    routing_method: str | None = None,
    routing_score: float | None = None,
    error_code: str | None = None,
    error_message: str | None = None,
) -> None:
    await _post_gateway_event(
        {
            "channel": "task:updated",
            "userId": user_id,
            "payload": {
                "taskId": task_id,
                "status": status,
                "agent": agent,
                "routingMethod": routing_method,
                "routingScore": routing_score,
                "errorCode": error_code,
                "errorMessage": error_message,
            },
        }
    )


async def publish_approval_event(
    _unused: Any = None,
    *,
    event_name: str,
    approval_payload: dict[str, Any],
) -> None:
    await _post_gateway_event(
        {
            "channel": event_name,
            "roleRoom": "role:manager",
            "payload": approval_payload,
        }
    )

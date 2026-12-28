from datetime import datetime, timedelta, timezone
from typing import Any

from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo import ReturnDocument

from app.events.emitter import emit_task_event, publish_approval_event, publish_task_updated
from app.governance.audit import write_audit_log
from app.orchestrator.state_machine import TaskState, transition_task_status


async def create_approval_record(
    db: AsyncIOMotorDatabase,  # type: ignore[type-arg]
    redis: Any = None,
    *,
    task_id: str,
    user_id: str,
    agent_id: str,
    action_type: str,
    value_paise: int,
    reason: str,
    execution_key: str,
    action_payload: dict[str, Any],
    timeout_hours: int = 24,
) -> dict[str, Any]:
    """Create a pending approval record (idempotent by executionKey) and notify managers."""
    existing = await db["approvals"].find_one({"executionKey": execution_key})
    if existing:
        return {
            "id": str(existing["_id"]),
            "taskId": str(existing["taskId"]),
            "status": existing["status"],
        }

    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(hours=timeout_hours)

    doc: dict[str, Any] = {
        "taskId": ObjectId(task_id),
        "requestedBy": ObjectId(user_id),
        "agent": agent_id,
        "actionType": action_type,
        "valuePaise": value_paise,
        "reason": reason,
        "executionKey": execution_key,
        "actionPayload": action_payload,
        "status": "pending",
        "expiresAt": expires_at,
        "resumed": False,
        "createdAt": now,
        "updatedAt": now,
    }
    res = await db["approvals"].insert_one(doc)
    approval_id = str(res.inserted_id)

    await write_audit_log(
        db,
        task_id=task_id,
        actor_id=user_id,
        agent=agent_id,
        action="approval_created",
        input_data={"actionType": action_type, "valuePaise": value_paise, "executionKey": execution_key},
        output_data={"approvalId": approval_id, "expiresAt": expires_at.isoformat()},
    )

    payload = {
        "id": approval_id,
        "taskId": task_id,
        "agent": agent_id,
        "actionType": action_type,
        "valuePaise": value_paise,
        "reason": reason,
        "status": "pending",
        "expiresAt": expires_at.isoformat(),
        "createdAt": now.isoformat(),
    }
    await publish_approval_event(redis, event_name="approval:created", approval_payload=payload)
    return payload


async def execute_idempotent_action(
    db: AsyncIOMotorDatabase,  # type: ignore[type-arg]
    *,
    execution_key: str,
    task_id: str,
    user_id: str,
    agent_id: str,
    action_type: str,
    value_paise: int,
    note: str,
    action_payload: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Execute the approved or auto-approved action exactly once using unique executionKey."""
    now = datetime.now(timezone.utc)
    existing = await db["execution_records"].find_one({"executionKey": execution_key})
    if existing:
        return {"alreadyExecuted": True, "executionKey": execution_key}

    await db["execution_records"].insert_one(
        {
            "executionKey": execution_key,
            "taskId": ObjectId(task_id),
            "actionType": action_type,
            "valuePaise": value_paise,
            "executedAt": now,
        }
    )

    if action_type == "test_notification_action":
        await db["notifications"].insert_one(
            {
                "userId": ObjectId(user_id),
                "title": "System Check Action Executed",
                "body": f"{note} (Rs. {value_paise / 100:.2f})",
                "type": "agent_action",
                "isRead": False,
                "createdAt": now,
                "updatedAt": now,
            }
        )
    elif action_type == "create_purchase_order" and action_payload and "poPayload" in action_payload:
        po = action_payload["poPayload"]
        items = [
            {
                "productId": ObjectId(item["productId"]),
                "quantity": int(item["quantity"]),
                "unitPricePaise": int(item["unitPricePaise"]),
            }
            for item in po.get("items", [])
        ]
        await db["purchase_orders"].insert_one(
            {
                "supplierId": ObjectId(po["supplierId"]),
                "items": items,
                "totalPaise": int(po["totalPaise"]),
                "status": "ordered",
                "createdBy": ObjectId(user_id),
                "createdAt": now,
                "updatedAt": now,
            }
        )
        await db["notifications"].insert_one(
            {
                "userId": ObjectId(user_id),
                "title": "Purchase Order Approved & Ordered",
                "body": f"{note} (Rs. {value_paise / 100:.2f})",
                "type": "purchase_order",
                "isRead": False,
                "createdAt": now,
                "updatedAt": now,
            }
        )
    elif action_type == "process_refund" and action_payload and "refundPayload" in action_payload:
        rf = action_payload["refundPayload"]
        await db["returns"].insert_one(
            {
                "orderId": ObjectId(rf["orderId"]),
                "customerId": ObjectId(user_id),
                "reason": rf.get("reason", note),
                "refundPaise": int(rf["refundPaise"]),
                "status": "refunded",
                "createdAt": now,
                "updatedAt": now,
            }
        )
        await db["notifications"].insert_one(
            {
                "userId": ObjectId(user_id),
                "title": "Refund Processed",
                "body": f"Refund for {rf.get('orderNumber', '')} (Rs. {value_paise / 100:.2f}) has been processed.",
                "type": "refund",
                "isRead": False,
                "createdAt": now,
                "updatedAt": now,
            }
        )

    await write_audit_log(
        db,
        task_id=task_id,
        actor_id=user_id,
        agent=agent_id,
        action="action_executed",
        input_data={"executionKey": execution_key, "actionType": action_type, "valuePaise": value_paise},
        output_data={"executed": True},
    )
    return {"alreadyExecuted": False, "executionKey": execution_key}


async def decide_approval_atomic(
    db: AsyncIOMotorDatabase,  # type: ignore[type-arg]
    redis: Any = None,
    *,
    approval_id: str,
    manager_id: str,
    decision: str,
    reason: str | None = None,
) -> tuple[dict[str, Any], int]:
    """
    Atomically transition an approval from 'pending' -> 'approved' or 'rejected'.
    Returns (result_dict, http_status_code).
    """
    oid = ObjectId(approval_id)
    now = datetime.now(timezone.utc)

    existing = await db["approvals"].find_one({"_id": oid})
    if not existing:
        return {"code": "NOT_FOUND", "message": "Approval not found"}, 404

    if existing["status"] != "pending":
        return {"code": "CONFLICT", "message": "Approval has already been decided"}, 409

    expires_at = existing["expiresAt"]
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)

    if expires_at <= now:
        expired_doc = await db["approvals"].find_one_and_update(
            {"_id": oid, "status": "pending"},
            {
                "$set": {
                    "status": "expired",
                    "reason": "Approval expired after 24 hours.",
                    "decidedAt": now,
                    "updatedAt": now,
                }
            },
            return_document=ReturnDocument.AFTER,
        )
        if expired_doc:
            task_id = str(expired_doc["taskId"])
            user_id = str(expired_doc["requestedBy"])
            await _mark_task_rejected_on_expiry(db, redis, task_id=task_id, user_id=user_id, approval_id=approval_id)
        return {"code": "APPROVAL_EXPIRED", "message": "Approval has expired"}, 409

    target_status = "approved" if decision == "approve" else "rejected"
    updated = await db["approvals"].find_one_and_update(
        {"_id": oid, "status": "pending"},
        {
            "$set": {
                "status": target_status,
                "decidedBy": ObjectId(manager_id),
                "decidedAt": now,
                "reason": reason or existing.get("reason", ""),
                "updatedAt": now,
            }
        },
        return_document=ReturnDocument.AFTER,
    )
    if not updated:
        return {"code": "CONFLICT", "message": "Approval has already been decided"}, 409

    task_id = str(updated["taskId"])
    await write_audit_log(
        db,
        task_id=task_id,
        actor_id=manager_id,
        agent=updated.get("agent", "governance"),
        action=f"approval_{target_status}",
        input_data={"approvalId": approval_id},
        output_data={"status": target_status, "reason": reason or ""},
    )

    payload = {
        "id": approval_id,
        "taskId": task_id,
        "status": target_status,
        "decidedBy": manager_id,
        "decidedAt": now.isoformat(),
        "reason": updated.get("reason", ""),
    }
    await publish_approval_event(redis, event_name="approval:updated", approval_payload=payload)
    return payload, 200


async def _mark_task_rejected_on_expiry(
    db: AsyncIOMotorDatabase,  # type: ignore[type-arg]
    redis: Any = None,
    *,
    task_id: str,
    user_id: str,
    approval_id: str,
) -> None:
    task_doc = await db["agent_tasks"].find_one({"_id": ObjectId(task_id)})
    if task_doc and task_doc["status"] == TaskState.AWAITING_APPROVAL.value:
        await transition_task_status(
            db,
            task_id,
            TaskState.REJECTED,
            extra_updates={"errorMessage": "Approval expired after 24 hours."},
        )
        await emit_task_event(
            db,
            redis,
            task_id=task_id,
            user_id=user_id,
            event_type="task_rejected",
            status=TaskState.REJECTED.value,
            node="governance",
            summary="Approval expired after 24 hours; task rejected.",
            data={"approvalId": approval_id},
        )
        await publish_task_updated(
            redis,
            task_id=task_id,
            user_id=user_id,
            status=TaskState.REJECTED.value,
            error_code="APPROVAL_EXPIRED",
            error_message="Approval expired after 24 hours.",
        )


async def expire_stale_approvals(
    db: AsyncIOMotorDatabase,  # type: ignore[type-arg]
    redis: Any = None,
) -> int:
    """Background sweep: expire pending approvals past expiresAt and mark tasks REJECTED."""
    now = datetime.now(timezone.utc)
    cursor = db["approvals"].find({"status": "pending", "expiresAt": {"$lte": now}})
    count = 0
    async for doc in cursor:
        oid = doc["_id"]
        updated = await db["approvals"].find_one_and_update(
            {"_id": oid, "status": "pending"},
            {
                "$set": {
                    "status": "expired",
                    "reason": "Approval expired after 24 hours.",
                    "decidedAt": now,
                    "updatedAt": now,
                }
            },
            return_document=ReturnDocument.AFTER,
        )
        if updated:
            count += 1
            await _mark_task_rejected_on_expiry(
                db,
                redis,
                task_id=str(updated["taskId"]),
                user_id=str(updated["requestedBy"]),
                approval_id=str(oid),
            )
            await publish_approval_event(
                redis,
                event_name="approval:updated",
                approval_payload={
                    "id": str(oid),
                    "taskId": str(updated["taskId"]),
                    "status": "expired",
                },
            )
    return count

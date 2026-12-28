import asyncio
from typing import Any

from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.agents.base import BaseReActAgent
from app.events.emitter import emit_task_event, publish_task_updated
from app.governance.approvals import expire_stale_approvals
from app.governance.audit import write_audit_log
from app.governance.checkpointer import MongoCheckpointSaver
from app.llm.provider import LLMProvider
from app.memory.context import save_task_context
from app.orchestrator.registry import AgentRegistryEntry
from app.orchestrator.router import OrchestratorRouter
from app.orchestrator.state_machine import TaskState, transition_task_status
from app.tools.customer_tools import build_customer_tool_registry
from app.tools.fulfilment_tools import build_fulfilment_tool_registry
from app.tools.insight_tools import build_insight_tool_registry
from app.tools.procurement_tools import build_procurement_tool_registry
from app.tools.registry import ToolRegistry, build_system_check_tool_registry


def get_tool_registry_for_agent(agent_id: str) -> ToolRegistry:
    if agent_id == "procurement":
        return build_procurement_tool_registry()
    if agent_id == "fulfilment":
        return build_fulfilment_tool_registry()
    if agent_id == "customer":
        return build_customer_tool_registry()
    if agent_id == "insight":
        return build_insight_tool_registry()
    return build_system_check_tool_registry()


async def process_task(
    *,
    db: AsyncIOMotorDatabase,  # type: ignore[type-arg]
    redis: Any = None,
    registry: dict[str, AgentRegistryEntry],
    router: OrchestratorRouter,
    llm: LLMProvider,
    task_id: str,
) -> None:
    """Process one task from RECEIVED -> ROUTED -> REASONING -> agent execution."""
    doc = await db["agent_tasks"].find_one({"_id": ObjectId(task_id)})
    if not doc:
        return

    current_status = doc["status"]
    # Crash recovery: never re-run terminal or already-paused/executing tasks
    if current_status != TaskState.RECEIVED.value:
        return

    user_id = str(doc["userId"])
    role = str(doc.get("userRole", "staff"))
    text = str(doc["text"])

    await save_task_context(db, task_id, {"userId": user_id, "role": role})

    await emit_task_event(
        db,
        redis,
        task_id=task_id,
        user_id=user_id,
        event_type="task_received",
        status=TaskState.RECEIVED.value,
        node="request",
        summary="Task received by RetailMind orchestrator.",
    )

    try:
        routing = await router.route(text)
    except Exception as exc:
        err_msg = f"Routing failed: {exc}"
        await transition_task_status(
            db,
            task_id,
            TaskState.FAILED,
            extra_updates={"errorCode": "ROUTING_FAILED", "errorMessage": err_msg},
        )
        await emit_task_event(
            db,
            redis,
            task_id=task_id,
            user_id=user_id,
            event_type="task_failed",
            status=TaskState.FAILED.value,
            node="orchestrator",
            summary=err_msg,
        )
        await publish_task_updated(
            redis,
            task_id=task_id,
            user_id=user_id,
            status=TaskState.FAILED.value,
            error_code="ROUTING_FAILED",
            error_message=err_msg,
        )
        return

    entry = registry[routing.agent_id]
    await transition_task_status(
        db,
        task_id,
        TaskState.ROUTED,
        extra_updates={
            "agent": entry.id,
            "intent": entry.id,
            "routingMethod": routing.method,
            "routingScore": routing.score,
        },
    )
    await write_audit_log(
        db,
        task_id=task_id,
        actor_id=user_id,
        agent=entry.id,
        action="task_routed",
        input_data={"text": text},
        output_data={
            "agent": entry.id,
            "method": routing.method,
            "score": routing.score,
            "status": entry.status,
        },
    )
    await emit_task_event(
        db,
        redis,
        task_id=task_id,
        user_id=user_id,
        event_type="task_routed",
        status=TaskState.ROUTED.value,
        node="orchestrator",
        agent_id=entry.id,
        summary=routing.reason,
        data={
            "agentId": entry.id,
            "agentName": entry.name,
            "colourKey": entry.colour_key,
            "method": routing.method,
            "score": routing.score,
        },
    )
    await publish_task_updated(
        redis,
        task_id=task_id,
        user_id=user_id,
        status=TaskState.ROUTED.value,
        agent=entry.id,
        routing_method=routing.method,
        routing_score=routing.score,
    )

    if entry.status == "planned":
        msg = f"{entry.name} is planned for a future step and is not active yet."
        await transition_task_status(
            db,
            task_id,
            TaskState.FAILED,
            extra_updates={"errorCode": "AGENT_NOT_AVAILABLE", "errorMessage": msg},
        )
        await emit_task_event(
            db,
            redis,
            task_id=task_id,
            user_id=user_id,
            event_type="task_failed",
            status=TaskState.FAILED.value,
            node="agent",
            agent_id=entry.id,
            summary=msg,
            data={"code": "AGENT_NOT_AVAILABLE"},
        )
        await publish_task_updated(
            redis,
            task_id=task_id,
            user_id=user_id,
            status=TaskState.FAILED.value,
            agent=entry.id,
            error_code="AGENT_NOT_AVAILABLE",
            error_message=msg,
        )
        return

    if role not in entry.allowed_roles:
        msg = f"Role '{role}' is not allowed to use {entry.name}."
        await transition_task_status(
            db,
            task_id,
            TaskState.FAILED,
            extra_updates={"errorCode": "FORBIDDEN_AGENT", "errorMessage": msg},
        )
        await emit_task_event(
            db,
            redis,
            task_id=task_id,
            user_id=user_id,
            event_type="task_failed",
            status=TaskState.FAILED.value,
            node="agent",
            agent_id=entry.id,
            summary=msg,
            data={"code": "FORBIDDEN_AGENT"},
        )
        await publish_task_updated(
            redis,
            task_id=task_id,
            user_id=user_id,
            status=TaskState.FAILED.value,
            agent=entry.id,
            error_code="FORBIDDEN_AGENT",
            error_message=msg,
        )
        return

    await transition_task_status(db, task_id, TaskState.REASONING)
    checkpointer = MongoCheckpointSaver(db)
    agent = BaseReActAgent(
        agent_id=entry.id,
        tool_registry=get_tool_registry_for_agent(entry.id),
        llm=llm,
        db=db,
        redis=redis,
        checkpointer=checkpointer,
    )
    await agent.run_task(task_id=task_id, user_id=user_id, role=role, user_text=text)


async def resume_approval_task(
    *,
    db: AsyncIOMotorDatabase,  # type: ignore[type-arg]
    redis: Any = None,
    llm: LLMProvider,
    approval_id: str,
) -> bool:
    """Resume a paused LangGraph task from MongoDB checkpointer after manager decision."""
    doc = await db["approvals"].find_one({"_id": ObjectId(approval_id)})
    if not doc or doc["status"] not in ("approved", "rejected"):
        return False
    if doc.get("resumed"):
        return True

    task_id = str(doc["taskId"])
    agent_id = str(doc.get("agent", "system_check"))
    decision = str(doc["status"])
    reason = str(doc.get("reason", ""))

    checkpointer = MongoCheckpointSaver(db)
    agent = BaseReActAgent(
        agent_id=agent_id,
        tool_registry=get_tool_registry_for_agent(agent_id),
        llm=llm,
        db=db,
        redis=redis,
        checkpointer=checkpointer,
    )
    await agent.resume_task(task_id=task_id, decision=decision, reason=reason)
    await db["approvals"].update_one(
        {"_id": ObjectId(approval_id)},
        {"$set": {"resumed": True}},
    )
    return True


async def recover_pending_approvals(
    *,
    db: AsyncIOMotorDatabase,  # type: ignore[type-arg]
    redis: Any = None,
    llm: LLMProvider,
) -> int:
    """Resume any decided approvals whose LangGraph resume call previously failed."""
    cursor = db["approvals"].find(
        {"status": {"$in": ["approved", "rejected"]}, "resumed": {"$ne": True}}
    )
    count = 0
    async for doc in cursor:
        ok = await resume_approval_task(
            db=db,
            redis=redis,
            llm=llm,
            approval_id=str(doc["_id"]),
        )
        if ok:
            count += 1
    return count


async def mongo_worker_loop(
    *,
    db: AsyncIOMotorDatabase,  # type: ignore[type-arg]
    registry: dict[str, AgentRegistryEntry],
    router: OrchestratorRouter,
    llm: LLMProvider,
    wakeup_event: asyncio.Event,
    stop_event: asyncio.Event,
) -> None:
    """Poll/wake on MongoDB `agent_tasks` with status=RECEIVED (no Redis needed)."""
    while not stop_event.is_set():
        try:
            cursor = db["agent_tasks"].find({"status": TaskState.RECEIVED.value}).sort("createdAt", 1).limit(10)
            tasks = await cursor.to_list(length=10)
            for doc in tasks:
                await process_task(
                    db=db,
                    registry=registry,
                    router=router,
                    llm=llm,
                    task_id=str(doc["_id"]),
                )
        except asyncio.CancelledError:
            break
        except Exception:
            await asyncio.sleep(1.0)

        wakeup_event.clear()
        try:
            await asyncio.wait_for(wakeup_event.wait(), timeout=2.0)
        except asyncio.TimeoutError:
            continue


async def governance_monitor_loop(
    *,
    db: AsyncIOMotorDatabase,  # type: ignore[type-arg]
    llm: LLMProvider,
    stop_event: asyncio.Event,
) -> None:
    while not stop_event.is_set():
        try:
            await expire_stale_approvals(db, None)
            await recover_pending_approvals(db=db, llm=llm)
        except asyncio.CancelledError:
            break
        except Exception:
            pass
        try:
            await asyncio.wait_for(stop_event.wait(), timeout=15.0)
        except asyncio.TimeoutError:
            continue

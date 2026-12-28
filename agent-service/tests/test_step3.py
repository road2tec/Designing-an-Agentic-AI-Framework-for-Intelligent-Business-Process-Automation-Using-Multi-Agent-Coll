import asyncio
from dataclasses import replace
import os
from datetime import datetime, timedelta, timezone
from typing import Any

import pytest
from bson import ObjectId
from fastapi.testclient import TestClient
from mongomock_motor import AsyncMongoMockClient

os.environ.setdefault("ENVIRONMENT", "test")
os.environ.setdefault("MONGODB_URI", "mongodb://localhost:27017/retail_test")
os.environ.setdefault("MONGODB_DB_NAME", "retail_test")
os.environ.setdefault("API_GATEWAY_URL", "http://127.0.0.1:4000")
os.environ.setdefault("INTERNAL_SERVICE_KEY", "test-internal-service-key-32-chars")
os.environ.setdefault("DEMO_MODE", "true")

from app.agents.base import BaseReActAgent
from app.governance.approvals import (
    decide_approval_atomic,
    execute_idempotent_action,
    expire_stale_approvals,
)
from app.governance.checkpointer import MongoCheckpointSaver
from app.governance.policy import evaluate_action_policy
from app.llm.provider import LLMProvider, LLMProviderError, call_with_retries
from app.main import app
from app.orchestrator.registry import build_agent_registry
from app.orchestrator.router import OrchestratorRouter
from app.orchestrator.state_machine import (
    InvalidStateTransitionError,
    TaskState,
    transition_task_status,
)
from app.orchestrator.worker import process_task, resume_approval_task
from app.tools.registry import ToolContext, build_system_check_tool_registry


class ScriptedLLM(LLMProvider):
    def __init__(self, responses: list[dict[str, Any]] | None = None) -> None:
        self.responses = list(responses or [])
        self.calls = 0
        self.embeddings: dict[str, list[float]] = {}

    async def embed(self, text: str, timeout_s: float = 8.0) -> list[float]:
        if text in self.embeddings:
            return self.embeddings[text]
        return [1.0, 0.0, 0.0]

    async def generate_json(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        timeout_s: float = 12.0,
    ) -> dict[str, Any]:
        self.calls += 1
        if self.responses:
            return self.responses.pop(0)
        return {"agent_id": "system_check", "reason": "LLM classified"}


def make_test_db_and_redis():
    client = AsyncMongoMockClient()
    db = client["retail_test"]
    return db, None


@pytest.mark.asyncio
async def test_1_routing_threshold_embedding_and_llm():
    registry = build_agent_registry("test")
    llm = ScriptedLLM()

    # Set role embeddings orthogonal in 3D so second dimension doesn't match other agents
    for aid, entry in registry.items():
        llm.embeddings[entry.role_prompt] = [1.0, 0.0, 0.0] if aid == "system_check" else [0.0, 0.0, 1.0]

    router = OrchestratorRouter(registry, llm, demo_mode=False)

    # High score (>= 0.55) -> embedding
    llm.embeddings["high"] = [1.0, 0.0, 0.0]
    res_high = await router.route("high")
    assert res_high.method == "embedding"
    assert res_high.agent_id == "system_check"

    # Exactly 0.55 -> embedding: cos([0.55, sqrt(1 - 0.55^2), 0], [1, 0, 0]) == 0.55
    llm.embeddings["exact"] = [0.55, (1 - 0.55**2) ** 0.5, 0.0]
    res_exact = await router.route("exact")
    assert res_exact.score == pytest.approx(0.55, abs=1e-4)
    assert res_exact.method == "embedding"

    # Below 0.55 -> LLM classification
    llm.embeddings["low"] = [0.54, (1 - 0.54**2) ** 0.5, 0.0]
    llm.responses = [{"agent_id": "procurement", "reason": "Needs procurement"}]
    res_low = await router.route("low")
    assert res_low.method == "llm"
    assert res_low.agent_id == "procurement"


@pytest.mark.asyncio
async def test_2_planned_agent_gives_agent_not_available():
    db, redis = make_test_db_and_redis()
    registry = build_agent_registry("test")
    registry["insight"] = replace(registry["insight"], status="planned")
    llm = ScriptedLLM()
    for aid, entry in registry.items():
        llm.embeddings[entry.role_prompt] = [1.0, 0.0] if aid == "insight" else [0.0, 1.0]
    llm.embeddings["Analyze sales anomaly"] = [1.0, 0.0]

    router = OrchestratorRouter(registry, llm, demo_mode=False)
    user_id = ObjectId()
    task_res = await db["agent_tasks"].insert_one(
        {
            "userId": user_id,
            "userRole": "manager",
            "idempotencyKey": "k1",
            "text": "Analyze sales anomaly",
            "status": TaskState.RECEIVED.value,
            "lastEventSequence": 0,
        }
    )
    task_id = str(task_res.inserted_id)

    await process_task(
        db=db,
        redis=redis,
        registry=registry,
        router=router,
        llm=llm,
        task_id=task_id,
    )

    updated = await db["agent_tasks"].find_one({"_id": task_res.inserted_id})
    assert updated is not None
    assert updated["status"] == TaskState.FAILED.value
    assert updated["errorCode"] == "AGENT_NOT_AVAILABLE"


@pytest.mark.asyncio
async def test_3_invalid_state_transitions_blocked():
    db, _ = make_test_db_and_redis()
    task_res = await db["agent_tasks"].insert_one(
        {
            "userId": ObjectId(),
            "text": "Test",
            "status": TaskState.RECEIVED.value,
        }
    )
    task_id = str(task_res.inserted_id)

    # Cannot jump directly from RECEIVED -> COMPLETED
    with pytest.raises(InvalidStateTransitionError):
        await transition_task_status(db, task_id, TaskState.COMPLETED)

    # Valid: RECEIVED -> ROUTED
    await transition_task_status(db, task_id, TaskState.ROUTED)
    # Invalid: ROUTED -> AWAITING_APPROVAL
    with pytest.raises(InvalidStateTransitionError):
        await transition_task_status(db, task_id, TaskState.AWAITING_APPROVAL)


@pytest.mark.asyncio
async def test_4_agent_stops_after_5_steps():
    db, redis = make_test_db_and_redis()
    loop_responses = [
        {"action": "tool", "tool_name": "get_store_summary", "tool_args": {}, "summary": f"Step {i}"}
        for i in range(10)
    ]
    llm = ScriptedLLM(loop_responses)
    task_res = await db["agent_tasks"].insert_one(
        {
            "userId": ObjectId(),
            "userRole": "staff",
            "text": "Loop forever",
            "status": TaskState.REASONING.value,
            "lastEventSequence": 0,
        }
    )
    task_id = str(task_res.inserted_id)
    agent = BaseReActAgent(
        agent_id="system_check",
        tool_registry=build_system_check_tool_registry(),
        llm=llm,
        db=db,
        redis=redis,
        checkpointer=MongoCheckpointSaver(db),
    )

    await agent.run_task(
        task_id=task_id,
        user_id=str(ObjectId()),
        role="staff",
        user_text="Loop forever",
    )

    updated = await db["agent_tasks"].find_one({"_id": task_res.inserted_id})
    assert updated is not None
    assert updated["status"] == TaskState.FAILED.value
    assert updated["stepsUsed"] == 5


@pytest.mark.asyncio
async def test_5_unknown_tools_and_invalid_arguments_blocked():
    db, _ = make_test_db_and_redis()
    tools = build_system_check_tool_registry()
    ctx = ToolContext(user_id=str(ObjectId()), role="staff", task_id=str(ObjectId()), db=db)

    unknown_res = await tools.invoke("delete_database", {}, ctx)
    assert unknown_res["ok"] is False
    assert "Unknown tool" in unknown_res["error"]

    bad_args_res = await tools.invoke("propose_test_action", {"value_paise": -500}, ctx)
    assert bad_args_res["ok"] is False
    assert "Invalid arguments" in bad_args_res["error"]


@pytest.mark.asyncio
async def test_6_llm_failure_retries_twice_then_fails():
    attempts = 0

    async def always_fail() -> None:
        nonlocal attempts
        attempts += 1
        raise LLMProviderError("upstream error")

    with pytest.raises(LLMProviderError):
        await call_with_retries(always_fail, max_retries=2, base_delay_s=0.01)

    assert attempts == 3  # initial + 2 retries


@pytest.mark.asyncio
async def test_7_and_8_policy_limits_and_missing_policy():
    db, _ = make_test_db_and_redis()

    # 8. Missing policy -> requires approval
    missing_dec = await evaluate_action_policy(db, policy_key="test_action_limit", value_paise=80000)
    assert missing_dec.requires_approval is True

    # Seed policy = Rs. 2,000 (200,000 paise)
    await db["policies"].insert_one({"key": "test_action_limit", "value": 200000})

    # 7. Rs. 800 (80,000) -> executes directly
    d800 = await evaluate_action_policy(db, policy_key="test_action_limit", value_paise=80000)
    assert d800.requires_approval is False

    # Exactly Rs. 2,000 (200,000) -> executes directly
    d2000 = await evaluate_action_policy(db, policy_key="test_action_limit", value_paise=200000)
    assert d2000.requires_approval is False

    # Rs. 3,500 (350,000) -> waits for approval
    d3500 = await evaluate_action_policy(db, policy_key="test_action_limit", value_paise=350000)
    assert d3500.requires_approval is True


@pytest.mark.asyncio
async def test_9_and_10_approve_reject_expiry_and_concurrent_idempotency():
    db, redis = make_test_db_and_redis()
    manager_id = str(ObjectId())
    user_id = ObjectId()

    # Create task + pending approval
    task_res = await db["agent_tasks"].insert_one(
        {"userId": user_id, "text": "Action", "status": TaskState.AWAITING_APPROVAL.value, "lastEventSequence": 0}
    )
    app_res = await db["approvals"].insert_one(
        {
            "taskId": task_res.inserted_id,
            "requestedBy": user_id,
            "agent": "system_check",
            "actionType": "test_notification_action",
            "valuePaise": 350000,
            "status": "pending",
            "expiresAt": datetime.now(timezone.utc) + timedelta(hours=24),
        }
    )
    approval_id = str(app_res.inserted_id)

    # 10. Two approvals at the same moment -> only one succeeds, second gets 409
    (res1, code1), (res2, code2) = await asyncio.gather(
        decide_approval_atomic(db, redis, approval_id=approval_id, manager_id=manager_id, decision="approve"),
        decide_approval_atomic(db, redis, approval_id=approval_id, manager_id=manager_id, decision="approve"),
    )
    codes = sorted([code1, code2])
    assert codes == [200, 409]

    # Idempotent execution executes only once
    e1 = await execute_idempotent_action(
        db,
        execution_key="exec-1",
        task_id=str(task_res.inserted_id),
        user_id=str(user_id),
        agent_id="system_check",
        action_type="test_notification_action",
        value_paise=350000,
        note="Once",
    )
    e2 = await execute_idempotent_action(
        db,
        execution_key="exec-1",
        task_id=str(task_res.inserted_id),
        user_id=str(user_id),
        agent_id="system_check",
        action_type="test_notification_action",
        value_paise=350000,
        note="Once",
    )
    assert e1["alreadyExecuted"] is False
    assert e2["alreadyExecuted"] is True
    assert await db["notifications"].count_documents({}) == 1

    # 9b. Reject works
    t2 = await db["agent_tasks"].insert_one(
        {"userId": user_id, "text": "Reject me", "status": TaskState.AWAITING_APPROVAL.value, "lastEventSequence": 0}
    )
    a2 = await db["approvals"].insert_one(
        {
            "taskId": t2.inserted_id,
            "requestedBy": user_id,
            "agent": "system_check",
            "actionType": "test_notification_action",
            "valuePaise": 350000,
            "status": "pending",
            "expiresAt": datetime.now(timezone.utc) + timedelta(hours=24),
        }
    )
    rej_res, rej_code = await decide_approval_atomic(
        db,
        redis,
        approval_id=str(a2.inserted_id),
        manager_id=manager_id,
        decision="reject",
        reason="Too expensive for test",
    )
    assert rej_code == 200
    assert rej_res["status"] == "rejected"

    # 9c. 24-hour expiry works
    t3 = await db["agent_tasks"].insert_one(
        {"userId": user_id, "text": "Expire me", "status": TaskState.AWAITING_APPROVAL.value, "lastEventSequence": 0}
    )
    a3 = await db["approvals"].insert_one(
        {
            "taskId": t3.inserted_id,
            "requestedBy": user_id,
            "agent": "system_check",
            "actionType": "test_notification_action",
            "valuePaise": 350000,
            "status": "pending",
            "expiresAt": datetime.now(timezone.utc) - timedelta(minutes=1),
        }
    )
    expired_count = await expire_stale_approvals(db, redis)
    assert expired_count == 1
    expired_task = await db["agent_tasks"].find_one({"_id": t3.inserted_id})
    assert expired_task is not None
    assert expired_task["status"] == TaskState.REJECTED.value
    expired_app = await db["approvals"].find_one({"_id": a3.inserted_id})
    assert expired_app is not None
    assert expired_app["status"] == "expired"


@pytest.mark.asyncio
async def test_11_and_12_paused_task_resumes_after_restart_and_crashed_worker_no_repeat():
    db, redis = make_test_db_and_redis()
    await db["policies"].insert_one({"key": "test_action_limit", "value": 200000})

    user_id = str(ObjectId())
    task_res = await db["agent_tasks"].insert_one(
        {
            "userId": ObjectId(user_id),
            "userRole": "staff",
            "idempotencyKey": "resume-key",
            "text": "Run a test action of Rs. 3500",
            "status": TaskState.REASONING.value,
            "lastEventSequence": 0,
        }
    )
    task_id = str(task_res.inserted_id)

    llm1 = ScriptedLLM(
        [
            {
                "action": "tool",
                "tool_name": "propose_test_action",
                "tool_args": {"value_paise": 350000, "note": "Test action Rs. 3500"},
                "summary": "Proposing Rs. 3500 test action.",
            }
        ]
    )
    agent1 = BaseReActAgent(
        agent_id="system_check",
        tool_registry=build_system_check_tool_registry(),
        llm=llm1,
        db=db,
        redis=redis,
        checkpointer=MongoCheckpointSaver(db),
    )
    await agent1.run_task(
        task_id=task_id,
        user_id=user_id,
        role="staff",
        user_text="Run a test action of Rs. 3500",
    )

    paused_task = await db["agent_tasks"].find_one({"_id": task_res.inserted_id})
    assert paused_task is not None
    assert paused_task["status"] == TaskState.AWAITING_APPROVAL.value

    approval = await db["approvals"].find_one({"taskId": task_res.inserted_id})
    assert approval is not None

    # 12. Crashed worker re-processing the same task does NOT repeat or alter paused task
    registry = build_agent_registry("test")
    await process_task(
        db=db,
        redis=redis,
        registry=registry,
        router=OrchestratorRouter(registry, llm1),
        llm=llm1,
        task_id=task_id,
    )
    assert await db["approvals"].count_documents({"taskId": task_res.inserted_id}) == 1

    # Manager approves
    manager_id = str(ObjectId())
    _, code = await decide_approval_atomic(
        db,
        redis,
        approval_id=str(approval["_id"]),
        manager_id=manager_id,
        decision="approve",
    )
    assert code == 200

    # 11. Simulate restart: brand-new BaseReActAgent + MongoCheckpointSaver resumes the paused task
    resumed = await resume_approval_task(
        db=db,
        redis=redis,
        llm=ScriptedLLM(),
        approval_id=str(approval["_id"]),
    )
    assert resumed is True

    final_task = await db["agent_tasks"].find_one({"_id": task_res.inserted_id})
    assert final_task is not None
    assert final_task["status"] == TaskState.COMPLETED.value
    assert await db["notifications"].count_documents({}) == 1


def test_15_wrong_internal_key_rejected():
    client = TestClient(app, raise_server_exceptions=False)
    res_missing = client.get("/internal/agents")
    assert res_missing.status_code == 401

    res_wrong = client.get("/internal/agents", headers={"X-Internal-Service-Key": "wrong-key"})
    assert res_wrong.status_code == 401

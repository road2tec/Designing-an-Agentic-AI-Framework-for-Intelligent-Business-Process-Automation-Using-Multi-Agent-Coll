import os
from datetime import datetime, timedelta, timezone

import pytest
from bson import ObjectId
from mongomock_motor import AsyncMongoMockClient

os.environ.setdefault("ENVIRONMENT", "test")
os.environ.setdefault("MONGODB_URI", "mongodb://localhost:27017/retail_test")
os.environ.setdefault("MONGODB_DB_NAME", "retail_test")
os.environ.setdefault("API_GATEWAY_URL", "http://127.0.0.1:4000")
os.environ.setdefault("INTERNAL_SERVICE_KEY", "test-internal-service-key-32-chars")
os.environ.setdefault("DEMO_MODE", "true")

from app.agents.base import BaseReActAgent
from app.governance.approvals import decide_approval_atomic
from app.governance.checkpointer import MongoCheckpointSaver
from app.llm.provider import DemoLLMProvider
from app.orchestrator.state_machine import TaskState
from app.orchestrator.worker import resume_approval_task
from app.tools.customer_tools import build_customer_tool_registry
from app.tools.insight_tools import (
    build_insight_tool_registry,
    compute_sales_anomaly_zscore,
)
from app.tools.registry import ToolContext


def test_insight_anomaly_exact_spec_values_and_zero_std():
    # Mean 52000, std 4000, x 40000 -> -3.0 (constructed with 29 values around 52000 with std 4000)
    # Using exact half 48000 and half 56000 -> mean=52000, std=4000
    series = [48000, 56000] * 15
    res = compute_sales_anomaly_zscore(series, 40000)
    assert res["mean"] == 52000.0
    assert res["std"] == 4000.0
    assert res["zScore"] == -3.0
    assert res["isAnomaly"] is True

    # Handle std = 0
    flat_res = compute_sales_anomaly_zscore([50000] * 10, 50000)
    assert flat_res["std"] == 0.0
    assert flat_res["zScore"] == 0.0
    assert flat_res["isAnomaly"] is False


@pytest.mark.asyncio
async def test_customer_rag_isolation_and_refund_policy():
    client = AsyncMongoMockClient()
    db = client["retail_test"]

    await db["policies"].insert_one({"key": "refund_limit_paise", "value": 200000})
    await db["knowledge_chunks"].insert_one(
        {
            "source": "return_policy",
            "title": "Return Window",
            "text": "Customers can return delivered packaged groceries within 7 days. Refunds up to Rs. 2,000 are automatic.",
        }
    )

    cust1_id = ObjectId()
    cust2_id = ObjectId()
    now = datetime.now(timezone.utc)

    # Order 800 Rs (cust1)
    await db["orders"].insert_one(
        {
            "_id": ObjectId(),
            "orderNumber": "ORD-2026-0001",
            "customerId": cust1_id,
            "items": [],
            "status": "delivered",
            "totalPaise": 80000,
            "createdAt": now - timedelta(days=2),
        }
    )
    # Order 3500 Rs (cust1)
    await db["orders"].insert_one(
        {
            "_id": ObjectId(),
            "orderNumber": "ORD-2026-0002",
            "customerId": cust1_id,
            "items": [],
            "status": "delivered",
            "totalPaise": 350000,
            "createdAt": now - timedelta(days=2),
        }
    )

    tools = build_customer_tool_registry()

    # Customer 2 cannot read Customer 1's order
    ctx2 = ToolContext(user_id=str(cust2_id), role="customer", task_id=str(ObjectId()), db=db)
    iso_res = await tools.invoke("get_order_status", {"order_id_or_number": "ORD-2026-0001"}, ctx2)
    assert iso_res["ok"] is False

    # Customer 1 RAG knowledge search works
    ctx1 = ToolContext(user_id=str(cust1_id), role="customer", task_id=str(ObjectId()), db=db)
    rag_res = await tools.invoke("search_knowledge", {"query": "return refund policy"}, ctx1)
    assert rag_res["ok"] is True
    assert len(rag_res["matches"]) == 1

    # Rs. 800 refund executes directly without approval
    t800 = await db["agent_tasks"].insert_one(
        {
            "userId": cust1_id,
            "userRole": "customer",
            "idempotencyKey": "ref-800",
            "text": "Request return and refund for ORD-2026-0001",
            "status": TaskState.REASONING.value,
            "lastEventSequence": 0,
        }
    )
    agent = BaseReActAgent(
        agent_id="customer",
        tool_registry=tools,
        llm=DemoLLMProvider(),
        db=db,
        checkpointer=MongoCheckpointSaver(db),
    )
    await agent.run_task(
        task_id=str(t800.inserted_id),
        user_id=str(cust1_id),
        role="customer",
        user_text="Request return and refund for ORD-2026-0001",
    )
    done800 = await db["agent_tasks"].find_one({"_id": t800.inserted_id})
    assert done800 is not None
    assert done800["status"] == TaskState.COMPLETED.value

    # Rs. 3,500 refund waits for manager approval, then executes on approve
    t3500 = await db["agent_tasks"].insert_one(
        {
            "userId": cust1_id,
            "userRole": "customer",
            "idempotencyKey": "ref-3500",
            "text": "Request return and refund for ORD-2026-0002",
            "status": TaskState.REASONING.value,
            "lastEventSequence": 0,
        }
    )
    await agent.run_task(
        task_id=str(t3500.inserted_id),
        user_id=str(cust1_id),
        role="customer",
        user_text="Request return and refund for ORD-2026-0002",
    )
    paused = await db["agent_tasks"].find_one({"_id": t3500.inserted_id})
    assert paused is not None
    assert paused["status"] == TaskState.AWAITING_APPROVAL.value

    approval = await db["approvals"].find_one({"taskId": t3500.inserted_id})
    assert approval is not None
    await decide_approval_atomic(
        db,
        None,
        approval_id=str(approval["_id"]),
        manager_id=str(ObjectId()),
        decision="approve",
    )
    await resume_approval_task(db=db, llm=DemoLLMProvider(), approval_id=str(approval["_id"]))
    done3500 = await db["agent_tasks"].find_one({"_id": t3500.inserted_id})
    assert done3500 is not None
    assert done3500["status"] == TaskState.COMPLETED.value
    assert await db["returns"].count_documents({"status": "refunded"}) == 2


@pytest.mark.asyncio
async def test_insight_agent_runs_anomaly_detection():
    client = AsyncMongoMockClient()
    db = client["retail_test"]
    prod_id = ObjectId()
    now = datetime.now(timezone.utc)

    for d in range(10, 1, -1):
        await db["sales_daily"].insert_one(
            {
                "date": now - timedelta(days=d),
                "productId": prod_id,
                "unitsSold": 10,
                "revenuePaise": 50000 if d % 2 == 0 else 54000,
            }
        )
    await db["sales_daily"].insert_one(
        {
            "date": now - timedelta(days=1),
            "productId": prod_id,
            "unitsSold": 1,
            "revenuePaise": 10000,
        }
    )

    mgr_id = ObjectId()
    t = await db["agent_tasks"].insert_one(
        {
            "userId": mgr_id,
            "userRole": "manager",
            "idempotencyKey": "ins-1",
            "text": "Detect sales anomaly",
            "status": TaskState.REASONING.value,
            "lastEventSequence": 0,
        }
    )
    agent = BaseReActAgent(
        agent_id="insight",
        tool_registry=build_insight_tool_registry(),
        llm=DemoLLMProvider(),
        db=db,
        checkpointer=MongoCheckpointSaver(db),
    )
    await agent.run_task(
        task_id=str(t.inserted_id),
        user_id=str(mgr_id),
        role="manager",
        user_text="Detect sales anomaly",
    )
    done = await db["agent_tasks"].find_one({"_id": t.inserted_id})
    assert done is not None
    assert done["status"] == TaskState.COMPLETED.value

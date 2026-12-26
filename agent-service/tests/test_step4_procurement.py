import os
from datetime import datetime, timedelta, timezone
from typing import Any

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
from app.tools.procurement import (
    compute_order_quantity,
    compute_reorder_point,
    exponential_smoothing_forecast,
    score_suppliers,
)
from app.tools.procurement_tools import build_procurement_tool_registry


def test_spec_formulas_exact_values():
    # Forecast: alpha=0.3, D=40, F=34 -> 35.8
    assert exponential_smoothing_forecast([40], alpha=0.3, initial_forecast=34) == 35.8

    # Reorder point: d=20, L=4, sigma=5, z=1.65 -> 96.5 -> 97
    assert compute_reorder_point(d=20, lead_time_days=4, sigma=5, z=1.65) == 97

    # Order quantity: R=7, stock=90 -> 146.5 -> 147
    assert (
        compute_order_quantity(
            d=20,
            lead_time_days=4,
            review_period_days=7,
            sigma=5,
            current_stock=90,
            z=1.65,
        )
        == 147
    )

    # Supplier scores: (92, 0.90, 3) = 0.386; (88, 0.70, 6) = 0.247; (95, 0.96, 2) = 0.421
    ranked = score_suppliers(
        [
            {"name": "S1", "price": 92, "rating": 0.90, "lead_time_days": 3},
            {"name": "S2", "price": 88, "rating": 0.70, "lead_time_days": 6},
            {"name": "S3", "price": 95, "rating": 0.96, "lead_time_days": 2},
        ]
    )
    by_name = {r["name"]: r["score"] for r in ranked}
    assert by_name["S1"] == pytest.approx(0.386, abs=1e-3)
    assert by_name["S2"] == pytest.approx(0.247, abs=1e-3)
    assert by_name["S3"] == pytest.approx(0.421, abs=1e-3)
    assert ranked[0]["name"] == "S3"


@pytest.mark.asyncio
async def test_procurement_draft_po_requires_approval_and_creates_po_on_approve():
    client = AsyncMongoMockClient()
    db = client["retail_test"]
    redis = None

    await db["policies"].insert_one({"key": "po_approval_required", "value": True})

    prod_id = ObjectId()
    sup_id = ObjectId()
    loc_id = ObjectId()
    await db["products"].insert_one(
        {
            "_id": prod_id,
            "sku": "GRN-001",
            "name": "Aged Basmati Rice 5kg",
            "category": "Staples & Grains",
            "pricePaise": 62000,
            "reorderPoint": 20,
            "safetyStock": 10,
            "isActive": True,
        }
    )
    await db["stock"].insert_one({"productId": prod_id, "locationId": loc_id, "quantity": 12})
    await db["suppliers"].insert_one(
        {
            "_id": sup_id,
            "name": "Deccan Agro Wholesale",
            "contact": "+91-98201-11220",
            "rating": 4.6,
            "leadTimeDays": 2,
            "isActive": True,
        }
    )
    await db["supplier_products"].insert_one(
        {"supplierId": sup_id, "productId": prod_id, "unitPricePaise": 45000}
    )

    user_id = str(ObjectId())
    task_res = await db["agent_tasks"].insert_one(
        {
            "userId": ObjectId(user_id),
            "userRole": "staff",
            "idempotencyKey": "po-demo-1",
            "text": "Draft a purchase order for GRN-001",
            "status": TaskState.REASONING.value,
            "lastEventSequence": 0,
        }
    )
    task_id = str(task_res.inserted_id)

    agent = BaseReActAgent(
        agent_id="procurement",
        tool_registry=build_procurement_tool_registry(),
        llm=DemoLLMProvider(),
        db=db,
        redis=redis,
        checkpointer=MongoCheckpointSaver(db),
    )

    await agent.run_task(
        task_id=task_id,
        user_id=user_id,
        role="staff",
        user_text="Draft a purchase order for GRN-001",
    )

    paused = await db["agent_tasks"].find_one({"_id": task_res.inserted_id})
    assert paused is not None
    assert paused["status"] == TaskState.AWAITING_APPROVAL.value

    approval = await db["approvals"].find_one({"taskId": task_res.inserted_id})
    assert approval is not None
    assert approval["actionType"] == "create_purchase_order"
    assert approval["valuePaise"] == 25 * 45000

    manager_id = str(ObjectId())
    _, code = await decide_approval_atomic(
        db,
        redis,
        approval_id=str(approval["_id"]),
        manager_id=manager_id,
        decision="approve",
    )
    assert code == 200

    resumed = await resume_approval_task(
        db=db,
        redis=redis,
        llm=DemoLLMProvider(),
        approval_id=str(approval["_id"]),
    )
    assert resumed is True

    completed = await db["agent_tasks"].find_one({"_id": task_res.inserted_id})
    assert completed is not None
    assert completed["status"] == TaskState.COMPLETED.value

    po_count = await db["purchase_orders"].count_documents({"supplierId": sup_id})
    assert po_count == 1

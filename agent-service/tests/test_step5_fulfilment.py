import os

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
from app.governance.checkpointer import MongoCheckpointSaver
from app.llm.provider import DemoLLMProvider
from app.orchestrator.state_machine import TaskState
from app.tools.fulfilment_tools import build_fulfilment_tool_registry


@pytest.mark.asyncio
async def test_fulfilment_agent_assigns_location_and_books_shipment():
    client = AsyncMongoMockClient()
    db = client["retail_test"]

    store_id = ObjectId()
    wh_id = ObjectId()
    prod_id = ObjectId()
    order_id = ObjectId()

    await db["stock_locations"].insert_many(
        [
            {"_id": store_id, "name": "Main Store", "type": "store"},
            {"_id": wh_id, "name": "Warehouse", "type": "warehouse"},
        ]
    )
    await db["products"].insert_one(
        {
            "_id": prod_id,
            "sku": "GRN-001",
            "name": "Aged Basmati Rice 5kg",
            "pricePaise": 62000,
            "reorderPoint": 20,
            "safetyStock": 10,
            "isActive": True,
        }
    )
    await db["stock"].insert_many(
        [
            {"productId": prod_id, "locationId": store_id, "quantity": 2},
            {"productId": prod_id, "locationId": wh_id, "quantity": 2},
        ]
    )
    await db["orders"].insert_one(
        {
            "_id": order_id,
            "orderNumber": "ORD-2026-0005",
            "customerId": ObjectId(),
            "items": [{"productId": prod_id, "name": "Aged Basmati Rice 5kg", "quantity": 4, "unitPricePaise": 62000}],
            "channel": "app",
            "status": "pending",
            "totalPaise": 248000,
        }
    )

    tools = build_fulfilment_tool_registry()
    from app.tools.registry import ToolContext

    ctx = ToolContext(user_id=str(ObjectId()), role="staff", task_id=str(ObjectId()), db=db)

    # Split shipment detects 2 from Main Store + 2 from Warehouse
    split_res = await tools.invoke("split_shipment", {"order_id_or_number": "ORD-2026-0005"}, ctx)
    assert split_res["ok"] is True
    assert split_res["requiresSplit"] is True

    # Reconcile stock updates Main Store quantity and writes audit log
    rec_res = await tools.invoke(
        "reconcile_stock",
        {"sku_or_id": "GRN-001", "location_name_or_id": "Main Store", "actual_quantity": 8},
        ctx,
    )
    assert rec_res["ok"] is True
    assert rec_res["newQuantity"] == 8
    assert await db["audit_logs"].count_documents({"action": "stock_reconciled"}) == 1

    # End-to-end fulfilment agent assigns location & books shipment
    user_id = str(ObjectId())
    task_res = await db["agent_tasks"].insert_one(
        {
            "userId": ObjectId(user_id),
            "userRole": "staff",
            "idempotencyKey": "fulfil-1",
            "text": "Assign location and book shipment for ORD-2026-0005",
            "status": TaskState.REASONING.value,
            "lastEventSequence": 0,
        }
    )
    agent = BaseReActAgent(
        agent_id="fulfilment",
        tool_registry=tools,
        llm=DemoLLMProvider(),
        db=db,
        checkpointer=MongoCheckpointSaver(db),
    )
    await agent.run_task(
        task_id=str(task_res.inserted_id),
        user_id=user_id,
        role="staff",
        user_text="Assign location and book shipment for ORD-2026-0005",
    )

    done_task = await db["agent_tasks"].find_one({"_id": task_res.inserted_id})
    assert done_task is not None
    assert done_task["status"] == TaskState.COMPLETED.value

    updated_order = await db["orders"].find_one({"_id": order_id})
    assert updated_order is not None
    assert updated_order["status"] == "shipped"

    shipment = await db["shipments"].find_one({"orderId": order_id})
    assert shipment is not None
    assert shipment["status"] == "in_transit"

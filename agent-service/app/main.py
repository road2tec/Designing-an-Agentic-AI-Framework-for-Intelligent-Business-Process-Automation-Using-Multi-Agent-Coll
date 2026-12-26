import asyncio
from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import FastAPI
from motor.motor_asyncio import AsyncIOMotorClient

from app.api.routes import router as internal_router
from app.config import get_settings
from app.llm.provider import DemoLLMProvider, OpenAICompatibleProvider
from app.orchestrator.registry import build_agent_registry
from app.orchestrator.router import OrchestratorRouter
from app.orchestrator.worker import governance_monitor_loop, mongo_worker_loop


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    settings = get_settings()

    mongo_client = AsyncIOMotorClient(settings.MONGODB_URI, serverSelectionTimeoutMS=5000)
    db = mongo_client[settings.MONGODB_DB_NAME]

    llm = (
        DemoLLMProvider()
        if settings.DEMO_MODE
        else OpenAICompatibleProvider(
            api_key=settings.LLM_API_KEY,
            model=settings.LLM_MODEL,
            embedding_model=settings.EMBEDDING_MODEL,
        )
    )
    registry = build_agent_registry(settings.ENVIRONMENT)
    router = OrchestratorRouter(registry, llm, demo_mode=settings.DEMO_MODE)
    wakeup_event = asyncio.Event()

    app.state.mongo_client = mongo_client
    app.state.db = db
    app.state.llm = llm
    app.state.registry = registry
    app.state.router = router
    app.state.wakeup_event = wakeup_event

    stop_event = asyncio.Event()
    worker_task = asyncio.create_task(
        mongo_worker_loop(
            db=db,
            registry=registry,
            router=router,
            llm=llm,
            wakeup_event=wakeup_event,
            stop_event=stop_event,
        )
    )
    monitor_task = asyncio.create_task(
        governance_monitor_loop(
            db=db,
            llm=llm,
            stop_event=stop_event,
        )
    )

    try:
        yield
    finally:
        stop_event.set()
        wakeup_event.set()
        worker_task.cancel()
        monitor_task.cancel()
        await asyncio.gather(worker_task, monitor_task, return_exceptions=True)
        mongo_client.close()


app = FastAPI(title="RetailMind Agent Service", version="1.0.0", lifespan=lifespan)
app.include_router(internal_router)

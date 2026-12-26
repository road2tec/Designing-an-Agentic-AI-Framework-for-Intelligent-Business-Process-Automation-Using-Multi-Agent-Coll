import hmac
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from pydantic import BaseModel, Field

from app.config import get_settings
from app.orchestrator.worker import resume_approval_task

router = APIRouter(prefix="/internal", tags=["internal"])


def verify_internal_key(
    x_internal_service_key: Annotated[str | None, Header()] = None,
) -> None:
    settings = get_settings()
    if not x_internal_service_key or not hmac.compare_digest(
        x_internal_service_key.encode("utf-8"),
        settings.INTERNAL_SERVICE_KEY.encode("utf-8"),
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid internal service key",
        )


class EnqueueTaskBody(BaseModel):
    taskId: str = Field(..., min_length=1)


@router.get("/health", dependencies=[Depends(verify_internal_key)])
async def internal_health(request: Request) -> dict[str, str]:
    db = request.app.state.db
    await db.command("ping")
    return {"status": "up"}


@router.get("/agents", dependencies=[Depends(verify_internal_key)])
async def list_agents(request: Request) -> dict[str, list[dict[str, object]]]:
    registry = request.app.state.registry
    agents = [
        {
            "id": e.id,
            "name": e.name,
            "description": e.description,
            "colourKey": e.colour_key,
            "capabilities": e.capabilities,
            "allowedRoles": e.allowed_roles,
            "status": e.status,
        }
        for e in registry.values()
    ]
    return {"agents": agents}


@router.post(
    "/tasks",
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[Depends(verify_internal_key)],
)
async def enqueue_task(body: EnqueueTaskBody, request: Request) -> dict[str, str]:
    request.app.state.wakeup_event.set()
    return {"taskId": body.taskId, "queued": "mongodb"}


@router.post(
    "/approvals/{approval_id}/resume",
    dependencies=[Depends(verify_internal_key)],
)
async def resume_approval(approval_id: str, request: Request) -> dict[str, object]:
    resumed = await resume_approval_task(
        db=request.app.state.db,
        llm=request.app.state.llm,
        approval_id=approval_id,
    )
    if not resumed:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Approval not ready for resume",
        )
    return {"approvalId": approval_id, "resumed": True}

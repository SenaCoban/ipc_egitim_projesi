"""Dashboard endpoints for KPI and department breakdown metrics."""

from typing import Any, Dict, List

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.dependencies import require_role
from app.core.database import _get_async_session
from app.schemas.dashboard.active_training_response import ActiveTrainingResponse
from app.services import dashboard_service

router = APIRouter()


@router.get(
    "/training-kpis",
    response_model=List[Dict[str, Any]],
    status_code=status.HTTP_200_OK,
)
async def get_training_kpis(
    db: AsyncSession = Depends(_get_async_session),
    _current_user: Any = Depends(require_role("manager")),
):
    """Return completion percentage metrics per training type for dashboard charts."""
    return await dashboard_service.get_completion_percentage_by_training(db)


@router.get(
    "/department-breakdown",
    response_model=List[Dict[str, Any]],
    status_code=status.HTTP_200_OK,
)
async def get_department_breakdown(
    db: AsyncSession = Depends(_get_async_session),
    _current_user: Any = Depends(require_role("manager")),
):
    """Return per-department status counts for drill-down support."""
    return await dashboard_service.get_department_status_breakdown(db)


@router.get(
    "/active-trainings",
    response_model=List[ActiveTrainingResponse],
    status_code=status.HTTP_200_OK,
)
async def get_active_trainings(
    db: AsyncSession = Depends(_get_async_session),
    _current_user: Any = Depends(require_role("manager")),
):
    """Return active/planned trainings directly from the training table."""
    return await dashboard_service.get_active_trainings(db)

"""Training endpoints."""

from typing import Any, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import _get_async_session
from app.models.training import Training
from app.schemas.training.training_create import TrainingCreate
from app.schemas.training.training_update import TrainingUpdate
from app.services import training_service
from app.api.dependencies import require_role
from app.services.training_service import DuplicateTrainingTitleError

router = APIRouter()


@router.get("", response_model=List[Training], status_code=status.HTTP_200_OK)
async def get_trainings(
    db: AsyncSession = Depends(_get_async_session),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=100),
):
    """Get a paginated list of training records."""
    return await training_service.get_all_trainings(db, skip=skip, limit=limit)


@router.post("", response_model=Training, status_code=status.HTTP_201_CREATED)
async def create_training(
    training_in: TrainingCreate,
    db: AsyncSession = Depends(_get_async_session),
    current_user: Any = Depends(require_role("employee")),
):
    """Create a new training record."""
    try:
        return await training_service.create_training(db, training_in, created_by_user_id=current_user.id)
    except DuplicateTrainingTitleError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

@router.get("/announcement-log", response_model=List[dict], status_code=status.HTTP_200_OK)
async def get_announcement_log(
    db: AsyncSession = Depends(_get_async_session),
    limit: int = Query(10, ge=1, le=100),
):
    """Return the most recent training announcement log entries."""
    return await training_service.get_announcement_log(db, limit=limit)

@router.get("/history/report", response_model=List[dict], status_code=status.HTTP_200_OK)
async def get_training_history_report(
    db: AsyncSession = Depends(_get_async_session),
    egitim_adi: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    bolum_id: Optional[int] = Query(None),
    takim_id: Optional[int] = Query(None),
    personel_adi: Optional[str] = Query(None),
    include_inactive: bool = Query(False),
):
    """Get filtered training history report data."""
    return await training_service.get_training_history_report(
        db=db,
        egitim_adi=egitim_adi,
        status=status,
        bolum_id=bolum_id,
        takim_id=takim_id,
        personel_adi=personel_adi,
        include_inactive=include_inactive,
    )


@router.get("/{training_id}", response_model=Training, status_code=status.HTTP_200_OK)
async def get_training(
    training_id: int,
    db: AsyncSession = Depends(_get_async_session),
):
    """Get a single training record by id."""
    training = await training_service.get_training(db, training_id)
    if not training:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Training not found",
        )
    return training


@router.patch("/{training_id}", response_model=Training, status_code=status.HTTP_200_OK)
async def update_training(
    training_id: int,
    training_in: TrainingUpdate,
    db: AsyncSession = Depends(_get_async_session),
):
    """Update an existing training record."""
    try:
        training = await training_service.update_training(db, training_id, training_in)
    except DuplicateTrainingTitleError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    if not training:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Training not found",
        )
    return training


@router.delete("/{training_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_training(
    training_id: int,
    db: AsyncSession = Depends(_get_async_session),
):
    """Delete a training record by id."""
    deleted = await training_service.delete_training(db, training_id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Training not found",
        )

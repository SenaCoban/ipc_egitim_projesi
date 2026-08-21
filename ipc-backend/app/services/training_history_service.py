"""Service layer for training-history business logic."""

import calendar
from datetime import datetime
from typing import List, Optional, Sequence

from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from app.models.training_history import TrainingHistory
from app.repositories.training_history.training_history_repository import (
    training_history_repository,
)


async def get_training_history(
    db: AsyncSession, training_history_id: int
) -> Optional[TrainingHistory]:
    """Get a training history record by id."""
    return await training_history_repository.get(db, training_history_id)


async def get_all_training_histories(
    db: AsyncSession,
    skip: int = 0,
    limit: int = 100,
) -> List[TrainingHistory]:
    """Get a paginated list of training history records."""
    return await training_history_repository.get_multi(db, skip=skip, limit=limit)


async def create_training_history(
    db: AsyncSession, training_history_in: TrainingHistory
) -> TrainingHistory:
    """Create a training history record and apply status-engine rules."""
    history = training_history_in
    if history.status in {"failed:first", "failed:retry"}:
        history.created_at = datetime.utcnow()
        return await training_history_repository.create(db, history)

    if history.status == "passed":
        history.created_at = datetime.utcnow()
        return await training_history_repository.create(db, history)

    history.created_at = datetime.utcnow()
    return await training_history_repository.create(db, history)


async def update_training_history(
    db: AsyncSession,
    training_history_id: int,
    training_history_in: TrainingHistory,
) -> Optional[TrainingHistory]:
    """Update an existing training history record."""
    history = await training_history_repository.get(db, training_history_id)
    if not history:
        return None

    return await training_history_repository.update(db, history, training_history_in)


async def delete_training_history(
    db: AsyncSession, training_history_id: int
) -> Optional[bool]:
    """Delete a training history record by id."""
    history = await training_history_repository.get(db, training_history_id)
    if not history:
        return None

    return await training_history_repository.delete(db, training_history_id)


async def get_latest_attempts_per_user_training(
    db: AsyncSession,
    include_inactive: bool = False,
) -> Sequence[TrainingHistory]:
    """Return the latest attempt for each user/training combination."""
    return await training_history_repository.get_latest_attempts_per_user_training(
        db, include_inactive=include_inactive
    )


async def get_status_engine_summary(
    db: AsyncSession,
    user_id: Optional[int] = None,
    training_id: Optional[int] = None,
    include_inactive: bool = False,
) -> Sequence[TrainingHistory]:
    """Return the latest status-engine records for the requested scope."""
    return await training_history_repository.get_latest_attempts_per_user_training(
        db,
        user_id=user_id,
        training_id=training_id,
        include_inactive=include_inactive,
    )


def calculate_expiry_date(test_date: datetime, status: str, validity_months: int = 24) -> Optional[datetime]:
    """Calculate expiry date for a training based on status rules."""
    if status in {"failed:first", "failed:retry"}:
        return None
    if status == "passed":
        month_index = test_date.month - 1 + validity_months
        year = test_date.year + month_index // 12
        month = month_index % 12 + 1
        day = min(test_date.day, calendar.monthrange(year, month)[1])
        return test_date.replace(year=year, month=month, day=day)
    return None

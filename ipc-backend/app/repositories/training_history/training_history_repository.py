"""Training history repository implementation."""

from datetime import datetime, timedelta
import calendar
from typing import Any, Optional, Sequence

from sqlalchemy import and_, desc
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import func, select

from app.models.department import Department
from app.models.team import Team
from app.models.training import Training
from app.models.training_history import TrainingHistory
from app.models.user import User
from app.core.config import settings
from app.repositories.base_repository import BaseRepository


class TrainingHistoryRepository(BaseRepository):
    """Handles CRUD operations and filtered reporting for training histories."""

    def __init__(self):
        super().__init__(TrainingHistory)

    def _latest_history_subquery(self):
        return (
            select(
                TrainingHistory.user_id.label("user_id"),
                TrainingHistory.training_id.label("training_id"),
                func.max(TrainingHistory.created_at).label("latest_created_at"),
            )
            .group_by(TrainingHistory.user_id, TrainingHistory.training_id)
            .subquery()
        )

    def _join_latest_attempts(self, statement, latest_history):
        return statement.join(
            latest_history,
            and_(
                TrainingHistory.user_id == latest_history.c.user_id,
                TrainingHistory.training_id == latest_history.c.training_id,
                TrainingHistory.created_at == latest_history.c.latest_created_at,
            ),
        )

    @staticmethod
    def _add_months(value: datetime, months: int) -> datetime:
        month_index = value.month - 1 + months
        year = value.year + month_index // 12
        month = month_index % 12 + 1
        day = min(value.day, calendar.monthrange(year, month)[1])
        return value.replace(year=year, month=month, day=day)

    @classmethod
    def _expiry_date(cls, history: TrainingHistory, training: Training) -> Optional[datetime]:
        if history.status != "passed" or not history.created_at:
            return None
        return cls._add_months(
            history.created_at,
            int(getattr(training, "validity_months", 24) or 24),
        )

    @classmethod
    def _visible_status(
        cls,
        history: TrainingHistory,
        training: Training,
        reference_date: Optional[datetime] = None,
    ) -> str:
        if history.status != "passed":
            return history.status
        expiry_date = cls._expiry_date(history, training)
        if expiry_date and expiry_date < (reference_date or datetime.utcnow()):
            return "expired"
        return history.status

    async def get_latest_attempts_per_user_training(
        self,
        db: AsyncSession,
        user_id: Optional[int] = None,
        training_id: Optional[int] = None,
        include_inactive: bool = False,
    ) -> Sequence[TrainingHistory]:
        """Return the latest attempt for each user/training combination."""
        latest_history = self._latest_history_subquery()
        statement = self._join_latest_attempts(
            select(TrainingHistory, Training),
            latest_history,
        )
        statement = (
            statement.join(User, TrainingHistory.user_id == User.id)
            .join(Training, TrainingHistory.training_id == Training.id)
            .order_by(
                TrainingHistory.user_id,
                TrainingHistory.training_id,
                desc(TrainingHistory.created_at),
            )
        )

        if not include_inactive:
            statement = statement.where(User.is_active == 1)
        if user_id is not None:
            statement = statement.where(TrainingHistory.user_id == user_id)
        if training_id is not None:
            statement = statement.where(TrainingHistory.training_id == training_id)

        result = await db.execute(statement)
        histories = []
        for history, training in result.all():
            history.status = self._visible_status(history, training)
            histories.append(history)
        return histories

    async def get_expiring_histories(
        self,
        db: AsyncSession,
        reference_date: Optional[datetime] = None,
        window_days: Optional[int] = None,
    ) -> list[dict[str, Any]]:
        """Return latest passed active-user histories whose expiry date is within the reminder window."""
        reference_date = reference_date or datetime.utcnow()
        window_days = window_days or settings.TRAINING_REMINDER_WINDOW_DAYS
        latest_history = self._latest_history_subquery()
        statement = self._join_latest_attempts(
            select(TrainingHistory, Training, User),
            latest_history,
        )
        statement = (
            statement.join(Training, TrainingHistory.training_id == Training.id)
            .join(User, TrainingHistory.user_id == User.id)
            .where(TrainingHistory.status == "passed")
            .where(User.is_active == 1)
        )

        result = await db.execute(statement)
        rows: list[dict[str, Any]] = []
        for training_history, training, user in result.all():
            expiry_date = self._expiry_date(training_history, training)
            if not expiry_date:
                continue
            window_end = self._add_days(reference_date, window_days)
            if reference_date <= expiry_date <= window_end:
                rows.append(
                    {
                        "history": training_history,
                        "training": training,
                        "user": user,
                        "expiry_date": expiry_date,
                    }
                )
        return rows

    @staticmethod
    def _add_days(value: datetime, days: int) -> datetime:
        return value + timedelta(days=days)

    async def get_weekly_summary_items(
        self,
        db: AsyncSession,
    ) -> list[dict[str, Any]]:
        """Return active employees missing mandatory or expired trainings for weekly summaries."""
        latest_history = self._latest_history_subquery()
        statement = self._join_latest_attempts(
            select(User, Department, Team, Training, TrainingHistory),
            latest_history,
        )
        statement = (
            statement.join(User, User.id == TrainingHistory.user_id)
            .join(Team, User.team_id == Team.id)
            .join(Department, Team.department_id == Department.id)
            .join(Training, TrainingHistory.training_id == Training.id)
            .where(User.is_active == 1)
            .order_by(Department.name, Team.name, User.ad_soyad)
        )

        result = await db.execute(statement)
        rows = []
        for user, department, team, training, training_history in result.all():
            visible_status = self._visible_status(training_history, training)
            if visible_status not in {"not_taken", "expired"}:
                continue
            training_history.status = visible_status
            rows.append(
                {
                    "user": user,
                    "department": department,
                    "team": team,
                    "training": training,
                    "history": training_history,
                }
            )
        return rows

    async def get_filtered_report(
        self,
        db: AsyncSession,
        egitim_adi: Optional[str] = None,
        status: Optional[str] = None,
        bolum_id: Optional[int] = None,
        takim_id: Optional[int] = None,
        personel_adi: Optional[str] = None,
        include_inactive: bool = False,
    ) -> Sequence[tuple]:
        """Fetch latest consolidated training history records with optional filters."""
        latest_history = self._latest_history_subquery()
        statement = self._join_latest_attempts(
            select(User, Team, Department, Training, TrainingHistory),
            latest_history,
        )
        statement = (
            statement.join(User, User.id == TrainingHistory.user_id)
            .join(Team, User.team_id == Team.id)
            .join(Department, Team.department_id == Department.id)
            .join(Training, TrainingHistory.training_id == Training.id)
        )

        if not include_inactive:
            statement = statement.where(User.is_active == 1)
        if egitim_adi:
            statement = statement.where(Training.title == egitim_adi)
        if bolum_id:
            statement = statement.where(Department.id == bolum_id)
        if takim_id:
            statement = statement.where(Team.id == takim_id)
        if personel_adi:
            statement = statement.where(
                func.lower(User.ad_soyad).like(f"%{personel_adi.lower()}%")
            )

        statement = statement.order_by(TrainingHistory.created_at.desc())

        result = await db.execute(statement)
        rows = []
        for user, team, department, training, history in result.all():
            history.status = self._visible_status(history, training)
            if status and history.status != status:
                continue
            rows.append((user, team, department, training, history))
        return rows


training_history_repository = TrainingHistoryRepository()

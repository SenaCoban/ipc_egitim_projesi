"""Notification repository implementation."""

import calendar
from datetime import datetime
from typing import Any, Optional

from sqlalchemy import and_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import func, select

from app.core.config import settings
from app.models.training import Training
from app.models.training_history import TrainingHistory
from app.models.user import User


class NotificationRepository:
    """Data access for dashboard bell notifications."""

    @staticmethod
    def _add_months(value: datetime, months: int) -> datetime:
        month_index = value.month - 1 + months
        year = value.year + month_index // 12
        month = month_index % 12 + 1
        day = min(value.day, calendar.monthrange(year, month)[1])
        return value.replace(year=year, month=month, day=day)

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

    async def get_training_deadline_notifications(
        self,
        db: AsyncSession,
        reference_date: Optional[datetime] = None,
        window_days: Optional[int] = None,
    ) -> list[dict[str, Any]]:
        """Return renewal notifications for latest passed trainings nearing expiry."""
        reference_date = reference_date or datetime.utcnow()
        window_days = window_days or settings.TRAINING_REMINDER_WINDOW_DAYS
        latest_history = self._latest_history_subquery()
        statement = (
            select(TrainingHistory, Training, User)
            .join(
                latest_history,
                and_(
                    TrainingHistory.user_id == latest_history.c.user_id,
                    TrainingHistory.training_id == latest_history.c.training_id,
                    TrainingHistory.created_at == latest_history.c.latest_created_at,
                ),
            )
            .join(Training, TrainingHistory.training_id == Training.id)
            .join(User, TrainingHistory.user_id == User.id)
            .where(TrainingHistory.status == "passed")
            .where(User.is_active == 1)
            .order_by(TrainingHistory.created_at, User.ad_soyad, Training.title)
        )

        result = await db.execute(statement)
        notifications: list[dict[str, Any]] = []
        for history, training, user in result.all():
            if not history.created_at:
                continue

            deadline = self._add_months(
                history.created_at,
                int(getattr(training, "validity_months", 24) or 24),
            )
            remaining_days = (deadline.date() - reference_date.date()).days
            if remaining_days < 0 or remaining_days > window_days:
                continue

            user_full_name = (
                getattr(user, "ad_soyad", None)
                or f"{getattr(user, 'name', '')} {getattr(user, 'surname', '')}".strip()
                or getattr(user, "username", "")
            )
            notification_type = "danger" if remaining_days == 0 else "warning"
            notifications.append(
                {
                    "id": history.id,
                    "message": (
                        f"{user_full_name} kişisinin {training.title} eğitiminin süresinin dolmasına "
                        f"{remaining_days} gün kaldı"
                    ),
                    "type": notification_type,
                    "is_read": False,
                }
            )

        return notifications


notification_repository = NotificationRepository()

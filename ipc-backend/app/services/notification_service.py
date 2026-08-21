"""Notification service layer."""

from sqlalchemy.ext.asyncio import AsyncSession

from app.repositories.notification_repository import notification_repository


async def get_training_deadline_notifications(db: AsyncSession) -> list[dict]:
    """Return dashboard bell notifications for upcoming training deadlines."""
    return await notification_repository.get_training_deadline_notifications(db)

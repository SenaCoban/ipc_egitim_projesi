"""Notification endpoints."""

from typing import Any, List

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.dependencies import require_role
from app.core.database import _get_async_session
from app.schemas.notification.notification_response import NotificationResponse
from app.services import notification_service

router = APIRouter()


@router.get("", response_model=List[NotificationResponse], status_code=status.HTTP_200_OK)
async def get_notifications(
    db: AsyncSession = Depends(_get_async_session),
    _current_user: Any = Depends(require_role("employee")),
):
    """Return upcoming training deadline notifications for the dashboard bell."""
    return await notification_service.get_training_deadline_notifications(db)

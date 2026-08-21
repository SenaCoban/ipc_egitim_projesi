"""Notification read-state response schemas."""

from sqlmodel import SQLModel


class NotificationMarkReadResponse(SQLModel):
    """Response returned after marking one notification as read."""

    id: int
    is_read: bool


class NotificationReadAllResponse(SQLModel):
    """Response returned after marking all visible notifications as read."""

    updated_count: int

"""Notification response schema."""

from sqlmodel import SQLModel


class NotificationResponse(SQLModel):
    """Dashboard bell notification item."""

    id: int
    message: str
    type: str
    is_read: bool = False

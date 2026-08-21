"""Persistent per-user notification read state."""

from datetime import datetime
from typing import Optional

from sqlalchemy import Column, Integer, Sequence, UniqueConstraint
from sqlmodel import Field, SQLModel


class NotificationReadState(SQLModel, table=True):
    """Stores read state for dynamically computed notifications."""

    __tablename__ = "notification_read_state"
    __table_args__ = (
        UniqueConstraint(
            "user_id",
            "notification_key",
            name="uq_notification_read_state_user_key",
        ),
    )

    id: Optional[int] = Field(
        default=None,
        sa_column=Column(
            Integer,
            Sequence("NOTIFICATION_READ_STATE_ID_SEQ"),
            primary_key=True,
        ),
    )
    user_id: int = Field(foreign_key="user.id", index=True)
    notification_key: str = Field(index=True, max_length=255)
    is_read: bool = Field(default=True, index=True)
    read_at: Optional[datetime] = Field(default=None)
    created_at: datetime = Field(default_factory=datetime.utcnow)

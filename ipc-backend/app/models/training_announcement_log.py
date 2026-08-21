"""Training announcement log model definition."""

from datetime import datetime
from typing import Optional
from sqlalchemy import Column, Integer, Sequence
from sqlmodel import Field, SQLModel


class TrainingAnnouncementLog(SQLModel, table=True):
    """Records each time a training announcement is created/sent."""

    id: Optional[int] = Field(
        default=None,
        sa_column=Column(Integer, Sequence("TRAINING_ANNOUNCEMENT_LOG_ID_SEQ"), primary_key=True),
    )
    training_id: int = Field(foreign_key="training.id")
    training_title: str = Field(max_length=255)
    created_by_user_id: Optional[int] = Field(default=None, foreign_key="user.id")
    recipient_count: int = Field(default=0)
    email_sent: bool = Field(default=False)
    access_link: Optional[str] = Field(default=None, max_length=500)
    created_at: datetime = Field(default_factory=datetime.utcnow)
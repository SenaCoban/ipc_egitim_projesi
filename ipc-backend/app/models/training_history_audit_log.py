"""Training history audit log model definition."""

from datetime import datetime
from typing import Optional
from sqlalchemy import Column, Integer, Sequence
from sqlmodel import Field, SQLModel


class TrainingHistoryAuditLog(SQLModel, table=True):
    """Records manual edits made to training history records."""

    id: Optional[int] = Field(
        default=None,
        sa_column=Column(Integer, Sequence("TRAINING_HISTORY_AUDIT_LOG_ID_SEQ"), primary_key=True),
    )
    history_id: int = Field(foreign_key="traininghistory.id")
    changed_by_user_id: Optional[int] = Field(default=None, foreign_key="user.id")
    field_name: str = Field(max_length=100)
    old_value: Optional[str] = Field(default=None, max_length=500)
    new_value: Optional[str] = Field(default=None, max_length=500)
    created_at: datetime = Field(default_factory=datetime.utcnow)
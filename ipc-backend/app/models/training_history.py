"""Training history model definition."""

from datetime import datetime
from typing import Optional
from sqlalchemy import Column, Integer, Sequence
from sqlmodel import Field, SQLModel, Relationship


class TrainingHistoryBase(SQLModel):
    user_id: int = Field(foreign_key="user.id", index=True)
    training_id: int = Field(foreign_key="training.id", index=True)
    exam_note: float = Field(index=True)
    status: str = Field(index=True, max_length=255)  # passed, failed:first, failed:retry, expired
    attempt: int = Field(default=1)
    created_at: datetime = Field(default_factory=datetime.utcnow, index=True)


class TrainingHistory(TrainingHistoryBase, table=True):
    id: Optional[int] = Field(
        default=None,
        sa_column=Column(Integer, Sequence("TRAINING_HISTORY_ID_SEQ"), primary_key=True),
    )
    
    
    user: Optional["User"] = Relationship(back_populates="training_histories")
    training: Optional["Training"] = Relationship(back_populates="histories")

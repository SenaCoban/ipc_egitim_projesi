"""Title-based training requirement model definition."""

from datetime import datetime
from typing import Optional
from sqlalchemy import Column, Integer, Sequence
from sqlmodel import Field, SQLModel


class TitleTrainingRequirement(SQLModel, table=True):
    """Maps a job title to a training that is mandatory for that title."""

    id: Optional[int] = Field(
        default=None,
        sa_column=Column(Integer, Sequence("TITLE_TRAINING_REQ_ID_SEQ"), primary_key=True),
    )
    unvan: str = Field(max_length=255, index=True)
    training_id: int = Field(foreign_key="training.id")
    created_by_user_id: Optional[int] = Field(default=None, foreign_key="user.id")
    created_at: datetime = Field(default_factory=datetime.utcnow)
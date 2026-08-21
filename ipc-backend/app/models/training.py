"""Training model definition."""

from datetime import datetime
from typing import List, Optional

from sqlalchemy import Column, DateTime, Integer, Sequence, text
from sqlmodel import Field, Relationship, SQLModel


class TrainingBase(SQLModel):
    title: str = Field(index=True, unique=True, max_length=255)
    validity_months: int = Field(default=24)
    created_at: Optional[datetime] = Field(
        default=None,
        sa_column=Column(
            DateTime,
            nullable=True,
            server_default=text("CURRENT_TIMESTAMP"),
        ),
    )


class Training(TrainingBase, table=True):
    id: Optional[int] = Field(
        default=None,
        sa_column=Column(Integer, Sequence("TRAINING_ID_SEQ"), primary_key=True),
    )

    histories: List["TrainingHistory"] = Relationship(back_populates="training")

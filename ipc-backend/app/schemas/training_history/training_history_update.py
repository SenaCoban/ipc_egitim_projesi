"""training history update schema"""

from datetime import datetime
from typing import Literal

from sqlmodel import SQLModel, Field


TrainingStatus = Literal[
    "passed",
    "failed:first",
    "failed:retry",
    "expired",
    "not_taken",
]


class TrainingHistoryUpdate(SQLModel):
    """Training history update schema"""

    personel_id: int | None = Field(default=None, foreign_key="user.id")
    training_id: int | None = Field(default=None, foreign_key="training.id")
    tarih: datetime | None = Field(default=None)
    sınav_notu: float | None = Field(default=None)
    attempt: int | None = Field(default=None)
    durum: TrainingStatus | None = Field(default=None)

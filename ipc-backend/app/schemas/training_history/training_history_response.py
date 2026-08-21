"""training history response schema for endpoints"""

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


class TrainingHistoryResponse(SQLModel):
    """Training history response schema"""

    id: int | None = Field(default=None, primary_key=True)
    personel_id: int = Field(foreign_key="user.id", index=True)
    training_id: int = Field(foreign_key="training.id", index=True)
    tarih: datetime = Field(default_factory=datetime.utcnow, index=True)
    sınav_notu: float = Field(default=0.0, index=True)
    attempt: int = Field(default=1)
    durum: TrainingStatus = Field(index=True)
    success_average: float | None = Field(default=None)

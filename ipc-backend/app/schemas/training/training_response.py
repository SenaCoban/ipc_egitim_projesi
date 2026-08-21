"""training response schema for endpoints"""

from typing import Literal

from sqlmodel import SQLModel, Field


TrainingTitle = Literal[
    "IPC-A-610",
    "IPC-A-610 & J-STD-001",
    "IPC-7711/7721",
    "IPC/WHMA-A-620",
]


class TrainingResponse(SQLModel):
    """Training response schema"""

    id: int | None = Field(default=None, primary_key=True)
    title: TrainingTitle = Field(index=True, unique=True)
    validity_months: int = Field(default=24)

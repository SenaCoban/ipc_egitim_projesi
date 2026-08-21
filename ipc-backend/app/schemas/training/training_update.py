"""training update schema"""

from typing import Any

from pydantic import model_validator
from sqlmodel import SQLModel, Field

from app.schemas.training.training_create import (
    STANDARD_TRAINING_TITLES,
    TrainingTitle,
    normalize_training_title_payload,
)


class TrainingUpdate(SQLModel):
    """Training update schema"""

    @model_validator(mode="before")
    @classmethod
    def normalize_title_aliases(cls, data: Any) -> Any:
        """Map frontend field names such as egitim_adi to title."""
        return normalize_training_title_payload(data)

    title: TrainingTitle | None = Field(
        default=None,
        description="Standard IPC training title",
    )
    validity_months: int | None = Field(default=None)

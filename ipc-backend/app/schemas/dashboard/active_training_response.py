"""Dashboard active/planned training response schema."""

from datetime import datetime
from typing import Optional

from sqlmodel import SQLModel


class ActiveTrainingResponse(SQLModel):
    """Training row shown in the dashboard planned trainings section."""

    id: int
    title: str
    validity_months: int
    created_at: Optional[datetime] = None

"""INKA sync quarantine model definition."""

from datetime import datetime
from typing import Optional
from sqlalchemy import Column, Integer, Sequence
from sqlmodel import Field, SQLModel


class SyncQuarantine(SQLModel, table=True):
    """Records that failed INKA sync validation, kept for manual review."""

    id: Optional[int] = Field(
        default=None,
        sa_column=Column(Integer, Sequence("SYNC_QUARANTINE_ID_SEQ"), primary_key=True),
    )
    entity_type: str = Field(max_length=50)
    entity_id: Optional[int] = Field(default=None)
    reason: str = Field(max_length=500)
    created_at: datetime = Field(default_factory=datetime.utcnow)
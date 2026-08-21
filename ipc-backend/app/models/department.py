"""Department model definition."""

from typing import Optional, List
from sqlalchemy import Column, Integer, Sequence
from sqlmodel import Field, SQLModel, Relationship


class Department(SQLModel, table=True):
    """Department model"""
    id: Optional[int] = Field(
        default=None,
        sa_column=Column(Integer, Sequence("DEPARTMENT_ID_SEQ"), primary_key=True),
    )
    name: str = Field(index=True, unique=True, max_length=255)
    description: Optional[str] = Field(default=None, max_length=255)
    inka_bolum_id: Optional[int] = Field(default=None, index=True)
    
    teams: List["Team"] = Relationship(back_populates="department")

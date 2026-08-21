"""department create schema"""

from sqlmodel import SQLModel, Field


class DepartmentCreate(SQLModel):
    """Department create schema"""

    name: str = Field(min_length=2, max_length=255, index=True)
    description: str | None = Field(default=None, max_length=255)

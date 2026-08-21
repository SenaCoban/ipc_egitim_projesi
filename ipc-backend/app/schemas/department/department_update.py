"""department update schema"""

from sqlmodel import SQLModel, Field


class DepartmentUpdate(SQLModel):
    """Department update schema"""

    name: str | None = Field(default=None, min_length=2, max_length=255)
    description: str | None = Field(default=None, max_length=255)

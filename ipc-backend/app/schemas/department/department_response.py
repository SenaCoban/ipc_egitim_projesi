"""department response schema for endpoints"""

from sqlmodel import SQLModel, Field


class DepartmentResponse(SQLModel):
    """Department response schema"""

    id: int | None = Field(default=None, primary_key=True)
    name: str = Field(min_length=2, max_length=255, index=True)
    description: str | None = Field(default=None, max_length=255)

"""team response schema"""

from sqlmodel import SQLModel, Field


class TeamResponse(SQLModel):
    """team response model"""

    id: int | None = Field(default=None, primary_key=True)
    name: str = Field(index=True)

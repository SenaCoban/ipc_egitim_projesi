"""team schema"""

from sqlmodel import SQLModel, Field


class Team(SQLModel):
    """team model"""

    id: int | None = Field(default=None, primary_key=True)
    name: str = Field(index=True)
    headquarters: str

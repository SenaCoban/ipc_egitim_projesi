"""team update schema"""

from sqlmodel import SQLModel, Field


class TeamUpdate(SQLModel):
    """team update model"""

    name: str = Field(index=True)
    headquarters: str

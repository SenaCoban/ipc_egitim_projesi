"""team create schema"""

from sqlmodel import SQLModel, Field


class TeamCreate(SQLModel):
    """team  create model"""

    name: str = Field(index=True)
    headquarters: str

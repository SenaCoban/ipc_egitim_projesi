"""user schema"""

from sqlmodel import SQLModel, Field


class User(SQLModel):
    """User model"""

    id: int | None = Field(default=None, primary_key=True)
    name: str
    surname: str
    username: str = Field(unique=True, index=True)
    hashed_password: str
    email: str = Field(unique=True, index=True)
    is_active: bool = True
    team_id: int | None = Field(default=None, foreign_key="team.id")

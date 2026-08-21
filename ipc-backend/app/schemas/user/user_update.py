"""user update schema"""

from sqlmodel import SQLModel, Field


class UserUpdate(SQLModel):
    """UserUpdate schema"""

    name: str | None = None
    surname: str | None = None
    password: str | None = None
    unvan: str | None = Field(default=None, max_length=255)
    is_active: bool | None = None
    team_id: int | None = Field(default=None, foreign_key="team.id")

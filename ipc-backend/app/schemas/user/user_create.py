"""user create schema"""

from sqlmodel import SQLModel, Field


class UserCreate(SQLModel):
    """User create schema"""

    name: str
    surname: str
    ad_soyad: str | None = Field(default=None, max_length=255)
    username: str = Field(unique=True, index=True)
    email: str = Field(unique=True, index=True)
    password: str | None = None
    unvan: str | None = Field(default=None, max_length=255)
    team_id: int | None = Field(default=None, foreign_key="team.id")

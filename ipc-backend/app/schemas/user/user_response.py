"""user response schema for endpoints"""

from typing import List

from sqlmodel import SQLModel, Field


class UserResponse(SQLModel):
    """User response schema"""

    id: int | None = Field(default=None, primary_key=True)
    name: str
    surname: str
    username: str = Field(unique=True, index=True)
    email: str = Field(unique=True, index=True)
    team_id: int | None = Field(default=None, foreign_key="team.id")
    ad_soyad: str | None = None
    unvan: str | None = None
    is_active: bool | None = None
    role: str | None = None
    role_label: str | None = None
    role_level: int | None = None
    permissions: List[str] | None = None
    screens: List[str] | None = None

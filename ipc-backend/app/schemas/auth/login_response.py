"""Authentication response schemas."""

from typing import Any

from sqlmodel import SQLModel


class LoginResponse(SQLModel):
    """Login response consumed by the frontend session and route guards."""

    access_token: str
    token_type: str
    role: str
    role_label: str
    role_level: int
    permissions: list[str]
    screens: list[str]
    user: dict[str, Any]

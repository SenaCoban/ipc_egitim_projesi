"""Authentication endpoints."""

import logging
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import _get_async_session
from app.core.config import settings
from app.core.security import create_access_token, verify_password
from app.core.roles import get_role_context
from app.repositories.user_repository import user_repository
from app.schemas.auth.login_response import LoginResponse
from app.services.ldap_service import LDAPAuthenticationError, authenticate_ldap_user

router = APIRouter()
logger = logging.getLogger(__name__)


def _normalize_login_identifier(identifier: str) -> str:
    """Normalize the username field sent by the frontend login form."""
    normalized = identifier.strip()
    if normalized.startswith("[") and "](mailto:" in normalized and normalized.endswith(")"):
        normalized = normalized.split("](mailto:", 1)[1][:-1]
    if normalized.lower().startswith("mailto:"):
        normalized = normalized.split(":", 1)[1]
    return normalized.strip()


def _is_active_user(user) -> bool:
    """Oracle stores booleans as NUMBER(1), so accept only True/1."""
    return getattr(user, "is_active", 0) == 1


@router.post("/login", response_model=LoginResponse, status_code=status.HTTP_200_OK)
async def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: AsyncSession = Depends(_get_async_session),
):
    """Authenticate a user and return a bearer token."""
    login_identifier = _normalize_login_identifier(form_data.username)
    user = await user_repository.get_by_login_identifier(db, login_identifier)

    ldap_enabled = str(getattr(settings, "LDAP_ENABLED", "false")).lower() == "true"
    if ldap_enabled and user is not None:
        try:
            ldap_authenticated = authenticate_ldap_user(
                login_identifier,
                form_data.password,
            )
        except LDAPAuthenticationError as exc:
            logger.warning("LDAP failed for %s: %s", login_identifier, exc)
            ldap_authenticated = False

        if not ldap_authenticated:
            if not verify_password(form_data.password, user.hashed_password):
                logger.warning("Both LDAP and local password failed for identifier=%s", login_identifier)
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Incorrect username or password",
                    headers={"WWW-Authenticate": "Bearer"},
                )

    elif user is None:
        logger.warning("Login failed: user not found for identifier=%s", login_identifier)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    elif not verify_password(form_data.password, user.hashed_password):
        logger.warning(
            "Login failed: wrong password for user_id=%s identifier=%s",
            user.id,
            login_identifier,
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not _is_active_user(user):
        logger.warning(
            "Login failed: inactive user_id=%s identifier=%s is_active=%s",
            user.id,
            login_identifier,
            user.is_active,
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Inactive user",
        )

    access_token = create_access_token(
        data={"sub": str(user.id)},
        expires_delta=timedelta(hours=8),
    )
    role_context = get_role_context(user)
    return {
        "access_token": access_token,
        "token_type": "bearer",
        **role_context,
        "user": {
            "id": user.id,
            "username": user.username,
            "email": user.email,
            "name": user.name,
            "surname": user.surname,
            "ad_soyad": user.ad_soyad,
            "unvan": user.unvan,
            "team_id": user.team_id,
            **role_context,
        },
    }

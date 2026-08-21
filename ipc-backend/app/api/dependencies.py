"""API dependencies for authentication and RBAC."""

from typing import Any, Callable, Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import _get_async_session
from app.core.security import ALGORITHM
from app.repositories.user_repository import user_repository

oauth2_scheme = OAuth2PasswordBearer(tokenUrl=f"{settings.API_VERSION}/auth/login")

ROLE_HIERARCHY = {
    "employee": 0,
    "chief_technician": 1,
    "department_manager": 2,
    "training_manager": 3,
    "admin": 4,
}

ROLE_LABELS = {
    "admin": "BT Yöneticisi",
    "training_manager": "Eğitim Sorumlusu",
    "department_manager": "Bölüm Yöneticisi",
    "chief_technician": "Baş Teknisyen",
    "employee": "Personel",
}

ROLE_SCREENS = {
    "admin": ["dashboard", "general_trainings", "training_create", "archive", "system_settings"],
    "training_manager": ["general_trainings", "training_create", "archive"],
    "department_manager": ["dashboard", "general_trainings", "training_create", "archive"],
    "chief_technician": ["training_create"],
    "employee": ["personal_archive"],
}

ROLE_PERMISSIONS = {
    "admin": [
        "view_all_records",
        "manage_system",
        "sync_data",
        "import_export",
        "manage_trainings",
        "view_reports",
    ],
    "training_manager": [
        "view_all_records",
        "manage_trainings",
        "manage_validity_rules",
        "view_reports",
        "view_archive",
    ],
    "department_manager": [
        "view_all_records",
        "assign_department_trainings",
        "approve_announcements",
        "view_reports",
        "view_archive",
    ],
    "chief_technician": [
        "view_team_records",
        "assign_team_trainings",
        "share_qr",
    ],
    "employee": [
        "view_own_trainings",
        "download_own_certificates",
    ],
}


def _raise_unauthorized(detail: str = "Could not validate credentials") -> None:
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


def _raise_forbidden(detail: str = "Insufficient permissions") -> None:
    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=detail)


def _is_active_user(user: Any) -> bool:
    """Oracle stores booleans as NUMBER(1), so accept only True/1."""
    return getattr(user, "is_active", 0) == 1


async def get_current_user(
    db: AsyncSession = Depends(_get_async_session),
    token: str = Depends(oauth2_scheme),
):
    """Decode JWT, validate the user, and ensure the account is active."""
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError as exc:
        raise _raise_unauthorized() from exc

    user_id = payload.get("sub")
    if user_id is None:
        _raise_unauthorized("Token payload missing subject")

    try:
        user_id = int(user_id)
    except (TypeError, ValueError):
        _raise_unauthorized("Invalid subject value")

    user = await user_repository.get(db, user_id)
    if user is None or not _is_active_user(user):
        _raise_unauthorized("User not found or inactive")

    return user


def _normalize_text(value: Optional[str]) -> str:
    return value.strip().casefold() if isinstance(value, str) else ""


def get_user_role(user: Any) -> str:
    """Infer the normalized role from the current user object."""
    if user is None:
        return "employee"

    full_name = _normalize_text(getattr(user, "ad_soyad", None))
    title = _normalize_text(getattr(user, "unvan", None))

    if full_name in {"elif çırpan", "elif cirpan"}:
        return "training_manager"

    if "bt yöneticisi" in title or "bt yoneticisi" in title or "admin" in title:
        return "admin"

    if any(keyword in title for keyword in ("müdür", "mudur", "direktör", "direktor", "yönetici", "yonetici")):
        return "department_manager"

    if "baş teknisyen" in title or "bas teknisyen" in title:
        return "chief_technician"

    return "employee"


def get_role_context(user: Any) -> dict[str, Any]:
    """Return the role payload consumed by frontend route guards."""
    role = get_user_role(user)
    return {
        "role": role,
        "role_label": ROLE_LABELS[role],
        "role_level": ROLE_HIERARCHY[role],
        "permissions": ROLE_PERMISSIONS[role],
        "screens": ROLE_SCREENS[role],
    }


def _normalize_required_role(required_role: str) -> str:
    normalized = _normalize_text(required_role)
    aliases = {
        "manager": "department_manager",
        "müdür": "department_manager",
        "mudur": "department_manager",
        "employee": "employee",
        "personel": "employee",
        "admin": "admin",
        "bt yöneticisi": "admin",
        "bt yoneticisi": "admin",
        "training_manager": "training_manager",
        "eğitim sorumlusu": "training_manager",
        "egitim sorumlusu": "training_manager",
        "chief_technician": "chief_technician",
        "baş teknisyen": "chief_technician",
        "bas teknisyen": "chief_technician",
    }
    return aliases.get(normalized, normalized)


def _has_required_role(user_role: str, required_role: str) -> bool:
    """Return true if the user's role level meets the required role level."""
    return ROLE_HIERARCHY.get(user_role, 0) >= ROLE_HIERARCHY.get(required_role, 0)


def require_role(required_role: str) -> Callable[..., Any]:
    """Create a dependency enforcing hierarchical access by normalized role."""
    normalized_required = _normalize_required_role(required_role)

    async def dependency(current_user=Depends(get_current_user)) -> Any:
        user_role = get_user_role(current_user)
        if not _has_required_role(user_role, normalized_required):
            _raise_forbidden(f"Requires {normalized_required} privileges")
        return current_user

    return dependency


def require_any_role(*allowed_roles: str) -> Callable[..., Any]:
    """Create a dependency allowing one of several exact normalized roles."""
    normalized_allowed = {_normalize_required_role(role) for role in allowed_roles}

    async def dependency(current_user=Depends(get_current_user)) -> Any:
        if get_user_role(current_user) not in normalized_allowed:
            _raise_forbidden("Required role not granted")
        return current_user

    return dependency


require_admin = require_role("admin")
require_manager = require_role("manager")
require_employee = require_role("employee")

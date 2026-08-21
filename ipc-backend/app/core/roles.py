"""Central role, permission, and screen mapping for auth responses and guards."""

from typing import Any, Optional

ROLE_HIERARCHY = {
    "employee": 0,
    "chief_technician": 1,
    "department_manager": 2,
    "training_manager": 3,
    "admin": 4,
}

ROLE_LABELS = {
    "admin": "BT Y\u00f6neticisi",
    "training_manager": "E\u011fitim Sorumlusu",
    "department_manager": "B\u00f6l\u00fcm Y\u00f6neticisi",
    "chief_technician": "Ba\u015f Teknisyen",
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
        "dashboard:view",
        "reports:view",
        "trainings:create",
        "trainings:manage",
        "archive:view",
        "system:manage",
        "data:sync",
        "data:import_export",
    ],
    "training_manager": [
        "reports:view",
        "trainings:create",
        "trainings:manage",
        "validity_rules:manage",
        "archive:view",
    ],
    "department_manager": [
        "dashboard:view",
        "reports:view",
        "trainings:create",
        "announcements:approve",
        "archive:view",
    ],
    "chief_technician": [
        "team_records:view",
        "trainings:create",
        "qr:share",
    ],
    "employee": [
        "own_trainings:view",
        "own_certificates:download",
    ],
}


def normalize_text(value: Optional[str]) -> str:
    """Normalize Turkish/user-entered labels for conservative role inference."""
    return value.strip().casefold() if isinstance(value, str) else ""


def get_user_role(user: Any) -> str:
    """Infer the normalized role from existing user fields."""
    if user is None:
        return "employee"

    full_name = normalize_text(getattr(user, "ad_soyad", None))
    title = normalize_text(getattr(user, "unvan", None))

    if getattr(user, "inka_per_id", None) == 68:
        return "training_manager"

    if "bt y\u00f6neticisi" in title or "bt yoneticisi" in title or "admin" in title:
        return "admin"

    manager_keywords = (
        "m\u00fcd\u00fcr",
        "mudur",
        "direkt\u00f6r",
        "direktor",
        "y\u00f6netici",
        "yonetici",
    )
    if any(keyword in title for keyword in manager_keywords):
        return "department_manager"

    if "ba\u015f teknisyen" in title or "bas teknisyen" in title:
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

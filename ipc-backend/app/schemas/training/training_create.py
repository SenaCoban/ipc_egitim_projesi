"""training create schema"""

from typing import Any, Literal

from pydantic import model_validator
from sqlmodel import SQLModel, Field

STANDARD_TRAINING_TITLES = (
    "IPC-A-610",
    "IPC-A-610 & J-STD-001",
    "IPC-7711/7721",
    "IPC/WHMA-A-620",
)

TrainingTitle = Literal[
    "IPC-A-610",
    "IPC-A-610 & J-STD-001",
    "IPC-7711/7721",
    "IPC/WHMA-A-620",
]

TRAINING_TITLE_ALIASES = (
    "egitim_adi",
    "eğitim_adi",
    "e?itim_adi",
    "egitimAdi",
    "eğitimAdı",
    "e?itimAd?",
    "training_name",
    "trainingName",
)

TARGET_FIELD_ALIASES = {
    "target_departments": ("hedef_bolumler", "hedef_b\u00f6l\u00fcmler", "targetDepartments"),
    "target_teams": ("hedef_takimlar", "hedef_tak\u0131mlar", "targetTeams"),
    "target_personnel": ("hedef_personeller", "hedef_personnel", "targetPersonnel"),
    "department_trainers": ("bolum_egitim_sorumlulari", "departmentTrainers"),
    "training_link": ("link", "egitim_linki", "e\u011fitim_linki", "trainingLink", "erisim_linki", "eri\u015fim_linki"),
    "qr_code": ("qr_png", "qr", "qrCode"),
}


def normalize_training_title_payload(data: Any) -> Any:
    """Allow frontend aliases for the training title and targeting fields."""
    if not isinstance(data, dict):
        return data

    normalized_data = dict(data)
    if not normalized_data.get("title"):
        for alias in TRAINING_TITLE_ALIASES:
            if normalized_data.get(alias):
                normalized_data["title"] = normalized_data[alias]
                break

    for canonical_field, aliases in TARGET_FIELD_ALIASES.items():
        if normalized_data.get(canonical_field) is not None:
            continue
        for alias in aliases:
            if normalized_data.get(alias) is not None:
                normalized_data[canonical_field] = normalized_data[alias]
                break
    return normalized_data


class TrainingCreate(SQLModel):
    """Training definition payload.

    Targeting fields are optional and are used only to resolve announcement
    recipients. They are not persisted on the Training row yet.
    """

    @model_validator(mode="before")
    @classmethod
    def normalize_title_aliases(cls, data: Any) -> Any:
        """Map frontend field names such as egitim_adi to title."""
        return normalize_training_title_payload(data)

    title: TrainingTitle = Field(
        index=True,
        unique=True,
        description="Standard IPC training title",
    )
    validity_months: int = Field(default=24)
    target_departments: list[int] = Field(default_factory=list)
    target_teams: list[int] = Field(default_factory=list)
    target_personnel: list[int] = Field(default_factory=list)
    department_trainers: dict[str, str] = Field(default_factory=dict)
    training_link: str | None = None
    qr_code: str | None = None
    baslangic_tarihi: str | None = None
    bitis_tarihi: str | None = None
    islem_turu: str | None = "YENI"

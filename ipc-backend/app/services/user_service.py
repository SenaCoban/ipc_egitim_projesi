"""Service Layer for User Business Logic"""

from datetime import datetime
from typing import List, Optional

from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from app.core.exceptions import email_exists_exception
from app.core.security import get_hash, verify_password
from app.models.training import Training
from app.models.training_history import TrainingHistory
from app.models.user import User
from app.repositories.training.training_repository import training_repository
from app.repositories.user_repository import user_repository
from app.schemas.user.user_create import UserCreate
from app.schemas.user.user_update import UserUpdate


GROUP_JSTD_001 = {
    "KART ONARIM SORUMLU TEKNİSYENİ",
    "KART ONARIM TEKNİSYENİ",
    "GÖZ TESTİ SORUMLU TEKNİSYENİ",
    "GÖZ TESTİ SORUMLU TEKNİSYEN YARDIMCISI",
    "GÖZ TESTİ TEKNİSYENİ",
    "KART ÜRETİM TEKNİSYENİ",
    "TEST ONARIM SORUMLU TEKNİSYENİ",
    "TEST ONARIM SORUMLU TEKNİSYEN YARDIMCISI",
    "TEST ONARIM TEKNİSYENİ",
    "SİSTEM VE SÜREÇ İYİLEŞTİRME TEKNİSYENİ",
    "SİSTEM VE SÜREÇ İYİLEŞTİRME SORUMLU TEKNİSYENİ",
    "ÜRETİM DESTEK TEKNİSYENİ",
    "TEST DESTEK TEKNİSYENİ",
}

GROUP_REPAIR_7711 = {
    "KART ONARIM SORUMLU TEKNİSYENİ",
    "KART ONARIM TEKNİSYENİ",
    "TEST ONARIM SORUMLU TEKNİSYENİ",
    "TEST ONARIM SORUMLU TEKNİSYEN YARDIMCISI",
    "TEST ONARIM TEKNİSYENİ",
}

GROUP_KABLAJ_EMM = {
    "KABLAJ ÜRETİM TEKNİSYENİ",
    "KABLAJ ÜRETİM SORUMLU TEKNİSYENİ",
    "ÜRÜN KALİTESİ TELEKOM BAŞ TEKNİSYENİ",
    "EMM-SEKTÖREL (EKİBİNİN BİR KISMI)",
}

GROUP_KABLAJ_BASE_610 = {
    "KABLAJ ÜRETİM TEKNİSYENİ",
    "KABLAJ ÜRETİM SORUMLU TEKNİSYENİ",
    "ÜRÜN KALİTESİ TELEKOM BAŞ TEKNİSYENİ",
}

GROUP_BASE_610 = {
    "OTOMATİK DİZGİ BAKIM-ONARIM VARDİYA AMİRİ",
    "OTOMATİK DİZGİ BAKIM-ONARIM SORUMLU TEKNİSYENİ",
    "BAKIM UZMAN TEKNİSYENİ",
    "BAKIM ONARIM SORUMLU TEKNİSYENİ",
    "OTOMATİK DİZGİ ÜRETİM VARDİYA AMİRİ",
    "OTOMATİK DİZGİ PROGRAMLAMA UZMAN TEKNİSYENİ",
    "OTOMATİK DİZGİ SORUMLU TEKNİSYENİ",
    "OTOMATİK DİZGİ VARDİYA SÜREÇ SORUMLU TEKNİSYENİ",
    "OTOMATİK DİZGİD DEPO TEKNİSYENİ",
    "OTOMATİK DİZGİ TEKNİSYENİ",
    "OTOMATİK DİZGİ PROGRAMLAMA TEKNİSYENİ",
    "OTOMATİK DİZGİ SÜREÇ SORUMLU TEKNİSYENİ",
    "OTOMATİK DİZGİ DEPO SORUMLU TEKNİSYENİ",
    "ÜRÜN KONTROL TEST TEKNİSYENİ",
    "OTOMATİK DİZGİ KONTROL VARDİYA SORUMLU TEKNİSYENİ",
    "ÜRÜN KONTROL VARDİYA SORUMLU TEKNİSYENİ",
    "ÜRÜN KONTROL TEST SORUMLU TEKNİSYENİ",
    "BAŞ TEKNİSYEN (TÜMÜ)",
    "EMM TEKNİSYENİ",
    "KAPLAMA TEKNİSYENİ",
    "KAPLAMA VARDİYA AMİRİ",
    "KART ÜRETİM SORUMLU TEKNİSYENİ",
    "SAVUNMA SİSTEMLERİ TEST VARDİYA AMİRİ",
    "TEST KIDEMLİ MÜHENDİSİ",
    "SAVUNMA SİSTEMLERİ ÜRETİM MÜHENDİSİ",
    "TEST MÜHENDİSİ",
    "SAVUNMA SİSTEMLERİ TEST BAŞ TEKNİSYENİ",
    "TEST SORUMLU TEKNİSYENİ",
    "TEST TEKNİSYENİ",
    "SAVUNMA SİSTEMLERİ TEST KIDEMLİ MÜHENDİSİ",
    "TELEKOM SİSTEMLERİ KART ÜRETİM BAŞ TEKNİSYENİ",
    "TELEKOM SİSTEMLERİ ÜRETİM UZMAN TEKNİSYENİ",
    "TELEKOM SİSTEMLERİ EMM BAŞ TEKNİSYENİ",
    "TEST BAŞ TEKNİSYENİ",
    "ÜRETİM SÜRECİ OPERASYON SORUMLUSU",
    "ÜRETİM SÜRECİ OPERASYONU YÖNETİCİ UZMANI",
    "ÜRETİM OPERASYONU TAKIM ÜYESİ",
    "ELEKTRONİK ÜRETİM MÜHENDİSİ, KIDEMLİ UZMAN",
    "ELEKTRONİK ÜRETİM KIDEMLİ MÜHENDİSİ",
    "ÜRETİM VARDİYA AMİRİ",
    "EMM SORUMLU TEKNİSYEN YARDIMCISI",
    "ÜRETİM VARDİYA SORUMLU TEKNİSYENİ",
    "TEST SORUMLU TEKNİSYEN YARDIMCISI",
    "MONTAJ TEKNİSYENİ",
    "OTOMOTİV TEST VARDİYA AMİRİ",
    "OTOMOTİV HAT LEHİM MAKİNASI SORUMLU TEKNİSYENİ",
    "OTOMOTİV HAT ÜRETİM SORUMLU TEKNİSYENİ",
    "KAPLAMA MAKİNASI TEKNİSYENİ",
    "LEHİM MAKİNASI TEKNİSYENİ",
    "ELEKTRONİK ÜRETİM BAŞ TEKNİSYENİ",
    "KAPLAMA SORUMLU TEKNİSYEN YARDIMCISI",
    "ÜRETİM DESTEK SORUMLU TEKNİSYENİ",
    "ÜRETİM DESTEK SORUMLU TEKNİSYEN YARDIMCISI",
    "MALZEME HAZIRLAMA TEKNİSYENİ",
    "TEST DESTEK SORUMLU TEKNİSYENİ",
    "TEST DESTEK TEKNİSYENİ",
    "GİRİŞ KALİTE KONTROL TEKNİSYENİ",
    "GİRİŞ KALİTE KONTROL SORUMLU TEKNİSYENİ",
    "TEDARİK KALİTE GÜVENCESİ MÜHENDİSİ",
    "TEDARİK KALİTE GÜVENCESİ KIDEMLİ MÜHENDİSİ",
    "ÜRÜN KALİTESİ MÜHENDİSİ",
    "ÜRÜN KALİTESİ BAŞ TEKNİSYENİ",
    "ÜRÜN KALİTESİ SORUMLU TEKNİSYENİ",
    "ÜRÜN KALİTESİ TEST TEKNİSYENİ",
    "SİSTEM VE SÜREÇ İYİLEŞTİRME VARDİYA AMİRİ",
    "ÜRÜN KALİTESİ KIDEMLİ MÜHENDİSİ",
    "ÜRÜN KALİTESİ MÜHENDİSİ",
    "ÜRÜN KALİTESİ TEST SORUMLU TEKNİSYENİ",
    "ÜRÜN KALİTESİ TELEKOM BAŞ TEKNİSYENİ",
    "ÜRÜN KALİTESİ OTOMOTİV BAŞ TEKNİSYENİ",
    "KART ÜRETİM SORUMLU TEKNİSYENİ",
}


def _normalize_unvan(unvan: Optional[str]) -> str:
    """Normalize a role title for case-insensitive matching."""
    return unvan.strip().upper() if unvan else ""


def resolve_mandatory_training_titles(unvan: Optional[str]) -> List[str]:
    """Resolve the mandatory training titles for a given job title."""
    normalized_unvan = _normalize_unvan(unvan)
    mandatory_titles: List[str] = []

    if normalized_unvan in {title.upper() for title in GROUP_BASE_610}:
        mandatory_titles.append("IPC-A-610")

    if normalized_unvan in {title.upper() for title in GROUP_KABLAJ_EMM}:
        mandatory_titles.append("IPC/WHMA-A-620")

    if normalized_unvan in {title.upper() for title in GROUP_KABLAJ_BASE_610}:
        mandatory_titles.append("IPC-A-610")

    if normalized_unvan in {title.upper() for title in GROUP_JSTD_001}:
        mandatory_titles.append("IPC-A-610 & J-STD-001")

    if normalized_unvan in {title.upper() for title in GROUP_REPAIR_7711}:
        mandatory_titles.append("IPC-7711/7721")

    return list(dict.fromkeys(mandatory_titles))


async def _assign_mandatory_trainings(
    db: AsyncSession,
    user_id: int,
    unvan: Optional[str],
) -> None:
    """Create missing training-history entries for mandatory IPC certifications."""
    mandatory_titles = resolve_mandatory_training_titles(unvan)
    if not mandatory_titles:
        return

    for title in mandatory_titles:
        training = await training_repository.get_by_title(db, title)
        if not training:
            training = await training_repository.create(
                db,
                Training(title=title, validity_months=24),
            )

        existing_history = await db.execute(
            select(TrainingHistory).where(
                TrainingHistory.user_id == user_id,
                TrainingHistory.training_id == training.id,
            )
        )
        if existing_history.scalars().first():
            continue

        history = TrainingHistory(
            user_id=user_id,
            training_id=training.id,
            exam_note=0.0,
            status="not_taken",
            attempt=1,
            created_at=datetime.utcnow(),
        )
        db.add(history)

    await db.flush()


async def get_user(db: AsyncSession, user_id: int) -> Optional[User]:
    """Get user by id."""
    return await user_repository.get(db, user_id)


async def get_all_users(db: AsyncSession, include_inactive: bool = False) -> List[User]:
    """Get all users."""
    return await user_repository.get_multi(db) if include_inactive else await user_repository.get_active(db)


async def create_user(db: AsyncSession, user_in: UserCreate) -> User:
    """Create new user with hashed password and mandatory training assignments."""
    existing = await user_repository.get_by_email(db, user_in.email)
    if existing:
        raise email_exists_exception()

    user_in_dict = user_in.model_dump(exclude_unset=True)
    password = user_in_dict.pop("password", None)
    if password is not None:
        user_in_dict["hashed_password"] = get_hash(password)
    elif "hashed_password" not in user_in_dict:
        user_in_dict["hashed_password"] = get_hash("")

    if not user_in_dict.get("ad_soyad"):
        user_in_dict["ad_soyad"] = (
            f"{user_in_dict.get('name', '')} {user_in_dict.get('surname', '')}"
        ).strip()
    if not user_in_dict.get("unvan"):
        user_in_dict["unvan"] = "Personel"

    created_user = await user_repository.create(db, User.model_validate(user_in_dict))
    await _assign_mandatory_trainings(db, created_user.id, created_user.unvan)
    return created_user


async def authenticate(db: AsyncSession, email: str, password: str) -> Optional[User]:
    """Authenticate user."""
    user = await user_repository.get_by_email(db, email)
    if not user:
        return None
    if not verify_password(password, user.hashed_password):
        return None
    return user


async def update_user(
    db: AsyncSession, user_id: int, user_in: UserUpdate
) -> Optional[User]:
    """Update user and ensure mandatory training assignments are present."""
    user = await user_repository.get(db, user_id)
    if not user:
        return None

    user_in_dict = user_in.model_dump(exclude_unset=True)
    password = user_in_dict.pop("password", None)
    if password is not None:
        user_in_dict["hashed_password"] = get_hash(password)

    if user_in_dict:
        updated_user = await user_repository.update(db, user, UserUpdate(**user_in_dict))
    else:
        updated_user = user

    effective_unvan = getattr(user_in, "unvan", None)
    if effective_unvan is None:
        effective_unvan = getattr(updated_user, "unvan", None)

    await _assign_mandatory_trainings(db, user_id, effective_unvan)
    return updated_user


async def delete_user(db: AsyncSession, user_id: int) -> Optional[bool]:
    """Delete user."""
    user = await user_repository.get(db, user_id)
    if not user:
        return None
    return await user_repository.delete(db, user_id)


async def get_by_team(
    db: AsyncSession, team_id: int, include_inactive: bool = False
) -> List[User]:
    """Get all users by team."""
    return await user_repository.get_by_team(
        db, team_id, include_inactive=include_inactive
    )

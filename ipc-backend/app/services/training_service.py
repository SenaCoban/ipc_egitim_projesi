"""Service layer for training-related business logic."""

import logging
from typing import List, Optional, Sequence

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.training import Training
from app.models.training_announcement_log import TrainingAnnouncementLog
from app.repositories.training.training_repository import training_repository
from app.repositories.training_history.training_history_repository import (
    training_history_repository,
)
from app.repositories.user_repository import user_repository
from app.models.training_history import TrainingHistory
from sqlalchemy import select
from app.schemas.training.training_create import STANDARD_TRAINING_TITLES, TrainingCreate
from app.schemas.training.training_update import TrainingUpdate
from app.services.mail_service import mail_service

ALLOWED_TRAINING_TITLES = set(STANDARD_TRAINING_TITLES)
logger = logging.getLogger(__name__)


class DuplicateTrainingTitleError(ValueError):
    """Raised when a training title already exists."""


def _invalid_training_title_message() -> str:
    return (
        "Training title must be one of the four standard IPC titles: "
        + ", ".join(STANDARD_TRAINING_TITLES)
    )


def _normalize_ids(values: Sequence[int] | None) -> list[int]:
    """Return unique positive ids while preserving request order."""
    normalized: list[int] = []
    seen: set[int] = set()
    for value in values or []:
        if value is None:
            continue
        item = int(value)
        if item <= 0 or item in seen:
            continue
        seen.add(item)
        normalized.append(item)
    return normalized


def _deduplicate_users(users: Sequence) -> list:
    """Deduplicate final recipients by user.id, with normalized email fallback.

    A person can be selected through department, team, and direct personnel at
    the same time. The email-sending layer must still send at most one message
    per user for the same training announcement.
    """
    recipients = []
    seen: set[tuple[str, str]] = set()
    for user in users:
        user_id = getattr(user, "id", None)
        email = (getattr(user, "email", "") or "").strip().lower()
        if user_id is not None:
            key = ("id", str(user_id))
        elif email:
            key = ("email", email)
        else:
            continue

        if key in seen or not email:
            continue
        seen.add(key)
        recipients.append(user)
    return recipients


async def _resolve_training_recipients(db: AsyncSession, training_in: TrainingCreate) -> list:
    """Resolve selected INKA department/team/personnel ids into a deduplicated user list."""
    from app.repositories.department_repository import department_repository
    from app.repositories.team_repository import team_repository

    inka_department_ids = _normalize_ids(training_in.target_departments)
    inka_team_ids = _normalize_ids(training_in.target_teams)
    inka_personnel_ids = _normalize_ids(training_in.target_personnel)

    team_ids = []
    for inka_id in inka_team_ids:
        team = await team_repository.get_by_inka_ekip_id(db, inka_id)
        if team:
            team_ids.append(team.id)

    user_ids = []
    for inka_id in inka_personnel_ids:
        user = await user_repository.get_by_inka_per_id(db, inka_id)
        if user:
            user_ids.append(user.id)

    # Departman seÃ§ildiÄŸinde departmandaki HERKES yerine sadece o departman
    # iÃ§in atanan eÄŸitim sorumlusu alÄ±cÄ± olur (frontend Ã¶nizlemesiyle tutarlÄ±).
    department_trainer_map = training_in.department_trainers or {}
    department_trainer_users = []
    for inka_id in inka_department_ids:
        trainer_inka_id = department_trainer_map.get(str(inka_id))
        if trainer_inka_id:
            trainer_user = await user_repository.get_by_inka_per_id(db, int(trainer_inka_id))
            if trainer_user:
                department_trainer_users.append(trainer_user)

    selected_users = []
    selected_users.extend(department_trainer_users)
    selected_users.extend(await user_repository.get_by_team_ids(db, team_ids))
    selected_users.extend(await user_repository.get_by_ids(db, user_ids))
    return _deduplicate_users(selected_users)


async def _send_training_announcements(
    db: AsyncSession,
    training: Training,
    training_in: TrainingCreate,
    created_by_user_id: int | None = None,
) -> int:
    """Send one announcement email per resolved recipient and return recipient count."""
    from app.repositories.department_repository import department_repository
    
    recipients = await _resolve_training_recipients(db, training_in)
    print(f"BULUNAN ALICI SAYISI: {len(recipients)}", flush=True)
    
    # İşlem türünü güvenli bir şekilde alıp büyük harfe çevirelim
    islem_turu = str(getattr(training_in, "islem_turu", "YENI") or "YENI").upper()

    # Duyuru (iptal degil) ise, henuz TRAININGHISTORY kaydi olmayan her alici icin
    # "Almadi" (not_taken) placeholder satiri olustur.
    if islem_turu != "IPTAL":
        for user in recipients:
            existing_history = await db.execute(
                select(TrainingHistory).where(
                    TrainingHistory.user_id == user.id,
                    TrainingHistory.training_id == training.id,
                )
            )
            if existing_history.scalars().first() is not None:
                continue

            db.add(
                TrainingHistory(
                    user_id=user.id,
                    training_id=training.id,
                    status="not_taken",
                    exam_note=0,
                    attempt=1,
                )
            )
        await db.commit()
    
    from app.repositories.team_repository import team_repository
    from sqlalchemy import text as sql_text

    for user in recipients:
        print(f"Mail gönderiliyor ({islem_turu}): {user.email}", flush=True)
        full_name = (
            getattr(user, "ad_soyad", None)
            or f"{getattr(user, 'name', '')} {getattr(user, 'surname', '')}".strip()
            or getattr(user, "username", "")
        )
        
        # 1. Personelin kendi maili ile başlıyoruz
        to_emails = [user.email]
        
        # 2. Personelin bağlı olduğu bölüm üzerinden yöneticinin mailini buluyoruz
        department_id = getattr(user, "department_id", None)
        dept = None
        if department_id:
            dept = await department_repository.get(db, department_id)

        # Rapor tablosu icin: bolum/takim adi, mevcut durum (varsa)
        team_id = getattr(user, "team_id", None)
        team = await team_repository.get(db, team_id) if team_id else None

        existing_history = await db.execute(
            select(TrainingHistory).where(
                TrainingHistory.user_id == user.id,
                TrainingHistory.training_id == training.id,
            )
        )
        history_row = existing_history.scalars().first()
        durum_map = {"passed": "Geçti", "failed:first": "Kaldı", "failed:retry": "Kaldı", "not_taken": "Almadı"}
        durum = durum_map.get(getattr(history_row, "status", None), "Almadı")

        # IK_PER_M / IK_GOREV / IK_ISYERI'den ek bilgileri cek (varsa)
        per_id = getattr(user, "inka_per_id", None)
        extra = {
            "sicil_no": None, "ekip": None, "ise_giris": None,
            "isyeri": None, "gorev_adi": None, "kadro_durumu": None,
        }
        bolum_adi = None
        if per_id:
            extra_result = await db.execute(
                sql_text(
                    """
                    SELECT
                        p.SICIL_NO, ek.EKIP, p.SON_ISE_BASLAMA_T,
                        p.KADRO_DURUM, g.GOREV_ADI, i.ISYERI_TANIM, ust.EKIP
                    FROM IK_PER_M p
                    LEFT JOIN IK_GOREV g ON g.GOREV_ID = p.GOREV_ID
                    LEFT JOIN IK_ISYERI i ON i.ISYERI_ID = p.LOK_ID
                    LEFT JOIN IK_EKIP ek ON ek.EKIP_ID = p.EKIP_ID
                    LEFT JOIN IK_EKIP ust ON ust.EKIP_ID = ek.PARENT_EKIP
                    WHERE p.PER_ID = :per_id
                    """
                ),
                {"per_id": per_id},
            )
            row = extra_result.fetchone()
            if row:
                extra = {
                    "sicil_no": row[0], "ekip": row[1], "ise_giris": row[2],
                    "kadro_durumu": row[3], "gorev_adi": row[4], "isyeri": row[5],
                }
                bolum_adi = row[6]

        await db.execute(
            sql_text(
                """
                INSERT INTO TRAININGANNOUNCEMENTRECIPIENT
                    (ANNOUNCEMENT_LOG_ID, PERSONEL_ADI, UNVANI, BOLUMU, TAKIMI, EGITIM, DURUM,
                     SICIL_NO, EKIP, ISE_GIRIS, ISYERI, GOREV_ADI, KADRO_DURUMU)
                VALUES
                    (:log_id, :ad, :unvan, :bolum, :takim, :egitim, :durum,
                     :sicil_no, :ekip, :ise_giris, :isyeri, :gorev_adi, :kadro_durumu)
                """
            ),
            {
                "log_id": None,
                "ad": full_name,
                "unvan": getattr(user, "unvan", "") or "",
                "bolum": (getattr(dept, "name", "") or bolum_adi or ""),
                "takim": getattr(team, "name", "") or "",
                "egitim": training.title,
                "durum": durum,
                **extra,
            },
        )

        # Tarih formatını gg.aa.yyyy (örn: 12.08.2026) haline getiren fonksiyon
        def format_date_tr(date_str: str) -> str:
            if not date_str:
                return ""
            parts = str(date_str).strip().split("T")[0].split("-")
            if len(parts) == 3:
                return f"{parts[2]}.{parts[1]}.{parts[0]}"
            return str(date_str)

        baslangic = format_date_tr(getattr(training_in, "baslangic_tarihi", ""))
        bitis = format_date_tr(getattr(training_in, "bitis_tarihi", ""))
        
        if baslangic and bitis:
            tarih_str = f"{baslangic} - {bitis}"
        elif baslangic:
            tarih_str = baslangic
        else:
            tarih_str = "12.08.2026"

        # EĞER İŞLEM TÜRÜ İPTAL İSE İPTAL MAİLİNİ ÇAĞIR
        if islem_turu == "IPTAL":
            await mail_service.send_training_cancellation(
                to_email=to_emails,
                ad_soyad=full_name,
                egitim_ad=training.title,
                tarih_araligi=tarih_str,
            )
        else:
            # NORMAL DUYURU MAİLİ
            if islem_turu == "IPTAL":
                await mail_service.send_training_cancellation(
                    to_email=to_emails,
                    ad_soyad=full_name,
                    egitim_ad=training.title,
                    tarih_araligi=tarih_str,
                )
            else:
                await mail_service.send_training_announcement(
                    to_email=to_emails,
                    ad_soyad=full_name,
                    egitim_ad=training.title,
                    tarih_araligi=tarih_str,
                    link=training_in.training_link or "",
                    qr_png=training_in.qr_code or "",
                )

    if recipients:
        logger.info(
            "Training announcement sent with deduplicated recipient_count=%s training_id=%s",
            len(recipients),
            training.id,
        )

    log_entry = TrainingAnnouncementLog(
        training_id=training.id,
        training_title=training.title,
        created_by_user_id=created_by_user_id,
        recipient_count=len(recipients),
        email_sent=bool(recipients),
        access_link=training_in.training_link,
    )
    db.add(log_entry)
    await db.flush()

    if recipients:
        await db.execute(
            sql_text(
                """
                UPDATE TRAININGANNOUNCEMENTRECIPIENT
                SET ANNOUNCEMENT_LOG_ID = :log_id
                WHERE ANNOUNCEMENT_LOG_ID IS NULL
                  AND MAIL_TARIHI >= SYSTIMESTAMP - INTERVAL '1' MINUTE
                """
            ),
            {"log_id": log_entry.id},
        )

    await db.commit()

    return len(recipients)


async def get_training(db: AsyncSession, training_id: int) -> Optional[Training]:
    """Get a training record by id."""
    return await training_repository.get(db, training_id)


async def get_all_trainings(
    db: AsyncSession,
    skip: int = 0,
    limit: int = 100,
) -> List[Training]:
    """Get a paginated list of training records."""
    return await training_repository.get_multi(db, skip=skip, limit=limit)


async def create_training(db: AsyncSession, training_in: TrainingCreate, created_by_user_id: int | None = None) -> Training:
    """Create a training record if missing, then send the announcement or cancellation."""
    if training_in.title not in ALLOWED_TRAINING_TITLES:
        raise ValueError(_invalid_training_title_message())

    existing = await training_repository.get_by_title(db, training_in.title)
    
    if existing:
        await _send_training_announcements(db, existing, training_in, created_by_user_id)
        return existing

    training_in.validity_months = 24
    training = await training_repository.create(db, training_in)
    await _send_training_announcements(db, training, training_in, created_by_user_id)
    return training


async def update_training(
    db: AsyncSession,
    training_id: int,
    training_in: TrainingUpdate,
) -> Optional[Training]:
    """Update an existing training record."""
    training = await training_repository.get(db, training_id)
    if not training:
        return None

    if training_in.title and training_in.title not in ALLOWED_TRAINING_TITLES:
        raise ValueError(_invalid_training_title_message())

    if training_in.title and training_in.title != training.title:
        existing = await training_repository.get_by_title(db, training_in.title)
        if existing and existing.id != training_id:
            raise DuplicateTrainingTitleError("Training with this title already exists.")

    if training_in.validity_months is not None:
        training_in.validity_months = 24
    return await training_repository.update(db, training, training_in)


async def delete_training(db: AsyncSession, training_id: int) -> Optional[bool]:
    """Delete a training record by id."""
    training = await training_repository.get(db, training_id)
    if not training:
        return None

    return await training_repository.delete(db, training_id)


async def get_training_by_title(
    db: AsyncSession,
    title: str,
) -> Optional[Training]:
    """Get a training record by title."""
    return await training_repository.get_by_title(db, title)


async def get_training_history_report(
    db: AsyncSession,
    egitim_adi: Optional[str] = None,
    status: Optional[str] = None,
    bolum_id: Optional[int] = None,
    takim_id: Optional[int] = None,
    personel_adi: Optional[str] = None,
    include_inactive: bool = False,
) -> Sequence[tuple]:
    """Get filtered training history report data from the repository layer."""
    return await training_history_repository.get_filtered_report(
        db=db,
        egitim_adi=egitim_adi,
        status=status,
        bolum_id=bolum_id,
        takim_id=takim_id,
        personel_adi=personel_adi,
        include_inactive=include_inactive,
    )


async def get_announcement_log(db: AsyncSession, limit: int = 10) -> List[dict]:
    """Return the most recent announcement log entries, newest first."""
    from sqlalchemy import select
    from app.models.user import User
    statement = (
        select(TrainingAnnouncementLog, User.ad_soyad)
        .join(User, User.id == TrainingAnnouncementLog.created_by_user_id, isouter=True)
        .order_by(TrainingAnnouncementLog.created_at.desc())
        .limit(limit)
    )
    result = await db.execute(statement)
    rows = result.all()
    return [
        {
            "id": r.TrainingAnnouncementLog.id,
            "training_title": r.TrainingAnnouncementLog.training_title,
            "recipient_count": r.TrainingAnnouncementLog.recipient_count,
            "email_sent": r.TrainingAnnouncementLog.email_sent,
            "access_link": r.TrainingAnnouncementLog.access_link,
            "created_at": r.TrainingAnnouncementLog.created_at,
            "created_by": r.ad_soyad,
        }
        for r in rows
    ]
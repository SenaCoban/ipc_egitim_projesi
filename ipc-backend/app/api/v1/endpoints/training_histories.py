"""Training history endpoints."""

from typing import List, Optional, Any
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import _get_async_session
from app.models.training_history import TrainingHistory
from app.repositories.training.training_repository import training_repository
from app.repositories.user_repository import user_repository
from app.schemas.training_history.training_history_create import TrainingHistoryCreate
from app.schemas.training_history.training_history_response import TrainingHistoryResponse
from app.services import training_history_service
from app.api.dependencies import require_role
from app.services.mail_service import mail_service

from app.repositories.dashboard_repository import dashboard_repository 

router = APIRouter()


def process_training_status_logic(history_record: TrainingHistory, is_passed: bool, is_renewal_attempt: bool = False):
    """
    İstediğin mantığı çalıştıran yardımcı fonksiyon:
    - İlk alışta kaldıysa -> 'almadı' / 'kaldı'
    - İlk alışta geçtiyse -> 'gecerli' (2 yıl geçerlilik süresiyle)
    - 2 yıl dolduğunda -> 'yenileme_gerekli' / 'gecersiz' tarafına düşer
    - Yenilemede kalırsa -> 'renewal_failed_at' alanına kırmızı gösterge için tarih işlenir
    """
    now = datetime.utcnow()
    
    if is_passed:
        history_record.passed_at = now
        history_record.status = "gecerli"
        # 2 yıl geçerlilik süresi (730 gün)
        history_record.expires_at = now + timedelta(days=730)
    else:
        if is_renewal_attempt:
            # Yenileme sınavında/süreçte kaldıysa
            history_record.renewal_failed_at = now
            history_record.status = "yenileme_gerekli"
        else:
            # İlk alışında kaldıysa
            history_record.status = "almadı"


@router.post("", response_model=TrainingHistoryResponse, status_code=status.HTTP_201_CREATED)
async def create_training_history(
    training_history_in: TrainingHistoryCreate,
    db: AsyncSession = Depends(_get_async_session),
):
    """Save a new training history record and run the status engine."""
    from app.repositories.user_repository import user_repository
    
    # 1. Önce inka_per_id ile kullanıcıyı bulmaya çalışalım
    existing_user = await user_repository.get_by_inka_per_id(db, training_history_in.user_id)
    
    # Eğer bulamazsa, belki doğrudan users tablosundaki ID (primary key) gönderilmiştir, onunla deneyelim
    if not existing_user:
        existing_user = await user_repository.get(db, training_history_in.user_id)

    # Hala kullanıcı veritabanında yoksa, geçici olarak otomatik oluşturalım ki eğitim ataması hiç takılmasın
    if not existing_user:
        try:
            from app.repositories.team_repository import team_repository
            resolved_team_id = None
            if training_history_in.inka_ekip_id:
                team = await team_repository.get_by_inka_ekip_id(db, training_history_in.inka_ekip_id)
                if team:
                    resolved_team_id = team.id

            new_user_data = {
                "inka_per_id": training_history_in.user_id,
                "name": f"Personel_{training_history_in.user_id}",
                "surname": "Kaydi",
                "ad_soyad": f"Personel {training_history_in.user_id}",
                "unvan": "Personel",
                "username": f"user_{training_history_in.user_id}",
                "email": f"{training_history_in.user_id}@karel.com.tr",
                "hashed_password": "dummy_password_sync",
                "is_active": True,
                "team_id": resolved_team_id,
            }
            existing_user = await user_repository.create(db, obj_in=new_user_data)
        except Exception as e:
            print(f"Otomatik kullanıcı oluşturulamadı: {e}")

    if not existing_user:
        raise HTTPException(
            status_code=400, 
            detail="Bu personel sistemde bulunamadı ve otomatik oluşturulamadı."
        )

    # Doğru yerel kullanıcı ID'sini (primary key) nesneye atıyoruz
    training_history_in.user_id = existing_user.id
    
    try:
        created_history = await training_history_service.create_training_history(db, training_history_in)
        
        # İstediğin durum mantığını ve tarihleri (passed_at, expires_at vb.) burada işleme alıyoruz
        if created_history:
            status_str = str(getattr(created_history, "status", "")).lower()
            is_passed_val = status_str in ["passed", "completed", "başarılı", "geçti", "gecerli"]
            
            # Yenileme denemesi mi kontrol edebiliriz (Attempt > 1 ise yenilemedir)
            is_retry = getattr(created_history, "attempt", 1) > 1
            
            process_training_status_logic(created_history, is_passed=is_passed_val, is_renewal_attempt=is_retry)
            db.add(created_history)
            await db.commit()
            await db.refresh(created_history)

        # Eğitim başarıyla oluşturulduktan sonra ilgili eğitime ait bilgileri ve maili tetikleyelim
        try:
            training = await training_repository.get(db, created_history.training_id) if hasattr(created_history, "training_id") else None
            training_title = getattr(training, "title", "Eğitim")
            expiry_date = str(getattr(created_history, "expires_at", "-"))

            status_val = getattr(created_history, "status", "").lower()
            if status_val in ["passed", "completed", "başarılı", "gecerli"]:
                await mail_service.send_certificate_notification(
                    to_email=existing_user.email,
                    ad_soyad=getattr(existing_user, "ad_soyad", "Personel"),
                    egitim_ad=training_title,
                    exam_note=str(getattr(created_history, "exam_note", "100")),
                    son_tarih=expiry_date,
                    link="http://localhost:3000/certificates/view",
                    qr_png=""
                )
        except Exception as mail_err:
            print(f"Mail gönderme hatası (Kritik değil): {mail_err}")

        return created_history
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except Exception as exc:
        import traceback
        print("--- BEKLENMEYEN 500 HATASI DETAYI ---")
        traceback.print_exc()
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(exc))


@router.get("", response_model=List[dict], status_code=status.HTTP_200_OK)
async def get_training_histories(
    db: AsyncSession = Depends(_get_async_session),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=100),
    include_inactive: bool = Query(False),
):
    return await dashboard_repository.get_training_history_records(
        db=db,
        include_inactive=include_inactive,
    )

@router.get("/report", response_model=List[dict], status_code=status.HTTP_200_OK)
async def get_required_trainings_report(
    db: AsyncSession = Depends(_get_async_session),
    training_name: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    department: Optional[str] = Query(None),
    team: Optional[str] = Query(None),
    username: Optional[str] = Query(None),
    include_inactive: bool = Query(False),
):
    """Eğitim Alması Gerekenler ekranı için bölüm/takım/personel bazlı liste."""
    return await training_repository.get_seri_elektronik_trainings(db=db)

@router.patch("/{history_id}", status_code=status.HTTP_200_OK)
async def update_training_history_status(
    history_id: int,
    payload: dict,
    db: AsyncSession = Depends(_get_async_session),
    current_user: Any = Depends(require_role("department_manager")),
):
    """Manually update a training history record's status (managers and above only)."""
    updated_record = await training_history_service.update_training_history_status(db, history_id, payload, changed_by_user_id=current_user.id)
    
    # Güncelleme sonrasında durum başarılı/yenileme ise tarihleri güncelleyelim
    if updated_record:
        new_status = str(payload.get("status", "")).lower()
        is_passed = new_status in ["passed", "completed", "başarılı", "geçti", "gecerli"]
        is_retry = getattr(updated_record, "attempt", 1) > 1
        
        process_training_status_logic(updated_record, is_passed=is_passed, is_renewal_attempt=is_retry)
        db.add(updated_record)
        await db.commit()
        await db.refresh(updated_record)

    try:
        if updated_record and hasattr(updated_record, "status") and str(updated_record.status).lower() in ["passed", "completed", "başarılı", "gecerli"]:
            user = await user_repository.get(db, updated_record.user_id) if hasattr(updated_record, "user_id") else None
            training = await training_repository.get(db, updated_record.training_id) if hasattr(updated_record, "training_id") else None
            
            if user and user.email:
                await mail_service.send_certificate_notification(
                    to_email=user.email,
                    ad_soyad=getattr(user, "ad_soyad", "Personel"),
                    egitim_ad=getattr(training, "title", "Eğitim"),
                    exam_note=str(getattr(updated_record, "exam_note", "100")),
                    son_tarih=str(getattr(updated_record, "expires_at", "-")),
                    link="http://localhost:3000/certificates/view",
                    qr_png=""
                )
    except Exception as mail_err:
        print(f"Güncelleme sonrası mail hatası (Kritik değil): {mail_err}")

    return updated_record

@router.get("/{history_id}/audit-log", status_code=status.HTTP_200_OK)
async def get_training_history_audit_log(
    history_id: int,
    db: AsyncSession = Depends(_get_async_session),
):
    """Return the audit log entries for a training history record."""
    return await training_history_service.get_audit_log(db, history_id)

@router.delete("/{history_id}", status_code=status.HTTP_200_OK)
async def delete_training_history(
    history_id: int,
    db: AsyncSession = Depends(_get_async_session),
):
    """Belirtilen eğitim geçmişi kaydını siler."""
    success = await training_history_service.delete_training_history(db, history_id)
    if not success:
        raise HTTPException(status_code=404, detail="Kayıt bulunamadı.")
    return {"message": "Kayıt başarıyla silindi."}

@router.post("/{history_id}/send-certificate-mail", status_code=status.HTTP_200_OK)
async def send_certificate_mail_manual(
    history_id: int,
    db: AsyncSession = Depends(_get_async_session),
):
    """Belirtilen eğitim geçmişi için manuel olarak sertifika maili gönderir."""
    history = await training_history_service.get_training_history(db, history_id)
    if not history:
        raise HTTPException(status_code=404, detail="Eğitim geçmişi bulunamadı.")
        
    user = await user_repository.get(db, history.user_id)
    training = await training_repository.get(db, history.training_id)
    
    if not user or not user.email:
        raise HTTPException(status_code=400, detail="Kullanıcı veya mail adresi bulunamadı.")

    await mail_service.send_certificate_notification(
        to_email=user.email,
        ad_soyad=getattr(user, "ad_soyad", "Personel"),
        egitim_ad=getattr(training, "title", "Eğitim"),
        exam_note=str(getattr(history, "exam_note", "100")),
        son_tarih=str(getattr(history, "expires_at", "-")),
        link="http://localhost:3000/certificates/view",
        qr_png=""
    )
    return {"message": "Sertifika maili başarıyla gönderildi."}
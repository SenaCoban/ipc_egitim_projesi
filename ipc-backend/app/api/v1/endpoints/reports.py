"""Report endpoints for filtered training datasets and CSV export."""

from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.dependencies import get_user_role, require_role
from app.core.database import _get_async_session
from app.repositories.training.training_repository import training_repository
from app.repositories.user_repository import user_repository
from app.services import dashboard_service, training_history_service
from app.services.certificate_service import generate_certificate_bytes
from fastapi.responses import StreamingResponse

router = APIRouter()


@router.get(
    "/general-trainings",
    response_model=List[Dict[str, Any]],
    status_code=status.HTTP_200_OK,
)
async def get_general_trainings_report(
    db: AsyncSession = Depends(_get_async_session),
    training_name: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    department: Optional[str] = Query(None),
    team: Optional[str] = Query(None),
    username: Optional[str] = Query(None),
    include_inactive: bool = Query(False),
    _current_user: Any = Depends(require_role("manager")),
):
    """Return the filtered general-trainings dataset for the reports screen."""
    return await dashboard_service.get_general_trainings_dataset(
        db=db,
        training_name=training_name,
        status=status,
        department=department,
        team=team,
        username=username,
        include_inactive=include_inactive,
    )


@router.get(
    "/general-trainings/export",
    status_code=status.HTTP_200_OK,
)
async def export_general_trainings_csv(
    db: AsyncSession = Depends(_get_async_session),
    training_name: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    department: Optional[str] = Query(None),
    team: Optional[str] = Query(None),
    username: Optional[str] = Query(None),
    include_inactive: bool = Query(False),
    _current_user: Any = Depends(require_role("manager")),
):
    """Stream the filtered general-trainings dataset as a CSV file with UTF-8 BOM."""
    csv_content = await dashboard_service.export_general_trainings_csv(
        db=db,
        training_name=training_name,
        status=status,
        department=department,
        team=team,
        username=username,
        include_inactive=include_inactive,
    )

    response = Response(content=csv_content, media_type="text/csv; charset=utf-8")
    response.headers["Content-Disposition"] = "attachment; filename=general_trainings.csv"
    response.headers["Cache-Control"] = "no-store"
    return response


@router.get(
    "/certificates/{history_id}/download",
    status_code=status.HTTP_200_OK,
)
async def download_certificate(
    history_id: int,
    db: AsyncSession = Depends(_get_async_session),
    current_user: Any = Depends(require_role("employee")),
):
    """Generate and stream a certificate download for a passed training history record."""
    history = await training_history_service.get_training_history(db, history_id)
    if not history:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Training history not found")

    if history.user_id != current_user.id and get_user_role(current_user) == "employee":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only download your own certificate",
        )

    user = await user_repository.get(db, history.user_id)
    training = await training_repository.get(db, history.training_id)
    if not user or not training:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Training context not found")

    certificate_bytes = await generate_certificate_bytes(history, user, training)
    return StreamingResponse(
        iter([certificate_bytes]),
        media_type="application/pdf",
        headers={
            "Content-Disposition": f"attachment; filename=certificate_{history_id}.pdf",
            "Cache-Control": "no-store",
        },
    )

@router.get(
    "/legacy-full",
    response_model=List[Dict[str, Any]],
    status_code=status.HTTP_200_OK,
)
async def get_legacy_full_report(
    db: AsyncSession = Depends(_get_async_session),
    _current_user: Any = Depends(require_role("manager")),
):
    """Return the legacy IPC training report, matching the historical APEX/mesai query."""
    from sqlalchemy import text
    from sqlalchemy.ext.asyncio import create_async_engine

    apex_url = "oracle+oracledb://APEX_KAREL:Ora!123@192.168.200.91:1521/?service_name=apxtest"
    engine = create_async_engine(apex_url)

    try:
        async with engine.connect() as connection:
            query = text("""
                SELECT
                    eb.egitim_baslik egitim_basligi,
                    e.aciklama as bolum_Adi,
                    ekip,
                    m.sicil_no,
                    m.ad||' '||m.soyad personel,
                    ik_gun_bul_yeni@mesai (m.per_id) ise_giris_tarihi,
                    i.isyeri_tanim,
                    G.GOREV_ADI,
                    KAD.KADRO,
                    CALisma_dURUMU kadro_durumu,
                    m.e_posta,
                    b.BASLANGIC_TARIH,
                    b.BITIS_TARIH,
                    a.GECTI_GECEMEDI sonuc,
                    decode(ik_cal_durum@mesai(m.per_id),'H','Çalışıyor','Çalışmıyor') calisma_durumu
                FROM XXIPC_EGITIM_KATILIMCI A, XXIPC_EGITIM_PLAN B, IK_PER_M@mesai M, ik.ik_bolum@mesai e,
                     ik_egitim_baslik@mesai eb, ik_ekip@mesai ekip, ik_isyeri@mesai i, ik_gorev@mesai g, ik_kadro@mesai kad
                WHERE
                    A.IPC_PLAN_ID = B.IPC_PLAN_ID and A.ONAY = 'Evet'
                    and m.per_id = a.per_id
                    and e.bolum_id = a.bolum_id
                    and b.EGITIM_BASLIK_ID = eb.baslik_id
                    and ekip.ekip_id = m.ekip_id
                    and i.isyeri_id = m.lok_id
                    AND M.GOREV_ID = G.GOREV_ID
                    AND G.KADRO_ID = KAD.KADRO_ID
            """)
            result = await connection.execute(query)
            rows = result.fetchall()
            columns = result.keys()
            return [dict(zip(columns, row)) for row in rows]
    finally:
        await engine.dispose()


@router.get(
    "/guncel",
    response_model=List[Dict[str, Any]],
    status_code=status.HTTP_200_OK,
)
async def get_guncel_report(
    db: AsyncSession = Depends(_get_async_session),
    _current_user: Any = Depends(require_role("manager")),
):
    """Return recipient-level records from sent training announcements."""
    from sqlalchemy import text
    result = await db.execute(text(
        """
        SELECT PERSONEL_ADI, UNVANI, BOLUMU, TAKIMI, EGITIM, DURUM,
               SICIL_NO, EKIP, ISE_GIRIS, ISYERI, GOREV_ADI, KADRO_DURUMU, MAIL_TARIHI
        FROM TRAININGANNOUNCEMENTRECIPIENT
        ORDER BY MAIL_TARIHI DESC
        """
    ))
    columns = [c.lower() for c in result.keys()]
    return [dict(zip(columns, row)) for row in result.fetchall()]

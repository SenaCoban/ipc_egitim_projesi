"""Dashboard and analytics service layer."""

from typing import Any, Dict, List, Optional
from datetime import date
from app.repositories.dashboard_repository import dashboard_repository


async def get_completion_percentage_by_training(
    db: AsyncSession,
) -> List[Dict[str, Any]]:
    """Get completion percentage per training type."""
    return await dashboard_repository.get_completion_percentage_by_training(db)


async def get_department_status_breakdown(
    db: AsyncSession,
) -> List[Dict[str, Any]]:
    """Get department-level status counts for dashboard drill-down views using direct repository method."""
    return await dashboard_repository.get_department_status_breakdown(db)


async def get_active_trainings(
    db: AsyncSession,
) -> List[Dict[str, Any]]:
    """Get active/planned trainings directly from the training table."""
    return await dashboard_repository.get_active_trainings(db)


async def get_general_trainings_dataset(
    db: AsyncSession,
    training_name: Optional[str] = None,
    status: Optional[str] = None,
    department: Optional[str] = None,
    team: Optional[str] = None,
    username: Optional[str] = None,
    include_inactive: bool = False,
    special_group: Optional[str] = None,
) -> List[Dict[str, Any]]:
    """Return a consolidated general-trainings dataset with normalized status labels and renewal/failure tracking."""
    raw_data = await dashboard_repository.get_general_trainings_dataset(
        db=db,
        training_name=training_name,
        status=status,
        department=department,
        team=team,
        username=username,
        include_inactive=include_inactive,
    )
    
    today = date.today()

    # Durum ve Yaşam Döngüsü Mantığının İşlenmesi (Ahmet örneği kurgusu)
    for row in raw_data:
        raw_result = row.get("raw_result") # Örn: 'Geçti', 'Kaldı'
        has_ever_passed = row.get("has_ever_passed", False)
        validity_end_date = row.get("validity_end_date") # 2 yıllık süre bitiş tarihi
        
        # 1. Hiç almadı veya ilk denemesinde kaldıysa -> 'Almadı'
        if not raw_result or raw_result == 'Almadı' or (raw_result == 'Kaldı' and not has_ever_passed):
            row["status"] = "Almadı"
        # 2. Daha önce geçmiş ama 2 yıllık süresi (validity_end_date) dolmuşsa -> 'Geçersiz / Yenileme Gerekli'
        elif validity_end_date and validity_end_date < today:
            row["status"] = "Geçersiz / Yenileme Gerekli"
        # 3. Geçerlilik süresi devam ediyorsa -> 'Geçerli'
        elif raw_result == 'Geçti':
            row["status"] = "Geçerli"
        else:
            # Varsayılan emniyet durumu
            db_status = row.get("status")
            if db_status in ["active", "passed", "Geçerli"]:
                row["status"] = "Geçerli"
            else:
                row["status"] = "Geçersiz / Yenileme Gerekli"
                
    return raw_data


async def export_general_trainings_csv(
    db: AsyncSession,
    training_name: Optional[str] = None,
    status: Optional[str] = None,
    department: Optional[str] = None,
    team: Optional[str] = None,
    username: Optional[str] = None,
    include_inactive: bool = False,
    special_group: Optional[str] = None,
) -> str:
    """Stream a filtered general-trainings dataset into a UTF-8 BOM CSV string."""
    return await dashboard_repository.export_general_trainings_csv(
        db=db,
        training_name=training_name,
        status=status,
        department=department,
        team=team,
        username=username,
        include_inactive=include_inactive,
    )
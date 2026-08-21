"""Department endpoints."""

from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import _get_async_session
from app.models.department import Department
from app.repositories.department_repository import department_repository

router = APIRouter()


@router.get("", response_model=List[Department], status_code=status.HTTP_200_OK)
async def get_departments(
    db: AsyncSession = Depends(_get_async_session),
):
    """List all departments and their child teams."""
    return await department_repository.get_multi(db)

@router.get("/inka-list", status_code=status.HTTP_200_OK)
async def get_inka_department_list(db: AsyncSession = Depends(_get_async_session)):
    """Return active INKA departments for pickers."""
    from sqlalchemy import text
    result = await db.execute(text("SELECT bolum_id, aciklama FROM ik_bolum WHERE bolum_end_date IS NULL"))
    return [dict(row._mapping) for row in result.all()]

@router.get("/{department_id}", response_model=Department, status_code=status.HTTP_200_OK)
async def get_department(
    department_id: int,
    db: AsyncSession = Depends(_get_async_session),
):
    """Get a single department by id."""
    department = await department_repository.get(db, department_id)
    if not department:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Department not found",
        )
    return department

@router.post("/sync-inka", status_code=status.HTTP_200_OK)
async def sync_departments_from_inka(
    db: AsyncSession = Depends(_get_async_session),
):
    """Manually trigger a one-time sync of departments from INKA (IK_BOLUM)."""
    return await department_repository.sync_from_inka(db)



"""Department repository implementation."""

from typing import Optional

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from app.models.department import Department
from app.repositories.base_repository import BaseRepository
from app.schemas.department.department_create import DepartmentCreate
from app.schemas.department.department_update import DepartmentUpdate


class DepartmentRepository(
    BaseRepository[Department, DepartmentCreate, DepartmentUpdate]
):
    """Handles specific database operations for departments."""

    def __init__(self):
        super().__init__(Department)

    async def get_by_name(self, db: AsyncSession, name: str) -> Optional[Department]:
        """Return a department by its name."""
        statement = select(Department).where(Department.name == name)
        result = await db.execute(statement)
        return result.scalars().first()

    async def get_by_inka_id(self, db: AsyncSession, inka_bolum_id: int) -> Optional[Department]:
        """Return a department by its INKA_BOLUM_ID."""
        statement = select(Department).where(Department.inka_bolum_id == inka_bolum_id)
        result = await db.execute(statement)
        return result.scalars().first()

    async def sync_from_inka(self, db: AsyncSession) -> dict:
        """Upsert departments from INKA ik_bolum."""
        rows = (await db.execute(text(
            "SELECT bolum_id, aciklama FROM ik_bolum WHERE bolum_end_date IS NULL"
        ))).all()
        synced = 0
        for row in rows:
            existing = await self.get_by_inka_id(db, row.bolum_id)
            if existing:
                existing.name = row.aciklama
                db.add(existing)
            else:
                db.add(Department(name=row.aciklama, inka_bolum_id=row.bolum_id))
            synced += 1
        await db.commit()
        return {"synced": synced}


department_repository = DepartmentRepository()
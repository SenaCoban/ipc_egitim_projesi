"""Base Class and methods for specific repositories"""

from typing import List, Optional, Type
from sqlmodel import SQLModel, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.config import settings


class BaseRepository[T: SQLModel, C: SQLModel, U: SQLModel]:
    """Generic Class for CRUD operations using SQLModel patterns."""

    def __init__(self, model: Type[T]):
        self.model = model

    async def get(self, db: AsyncSession, _id: int) -> Optional[T]:
        """Return a single record by its ID."""
        statement = select(self.model).where(getattr(self.model, "id") == _id)
        result = await db.execute(statement)
        return result.scalars().first()

    async def get_multi(
        self,
        db: AsyncSession,
        skip: int = settings.PAGINATION_OFFSET,
        limit: int = settings.PAGINATION_LIMIT,
    ) -> List[T]:
        """Get multiple records with pagination."""
        statement = (
            select(self.model)
            .order_by(getattr(self.model, "id"))
            .offset(skip)
            .limit(limit)
        )
        result = await db.execute(statement)
        return list(result.scalars().all())

    async def create(self, db: AsyncSession, obj_in: C) -> T:
        """Create a new record."""
        db_obj = self.model.model_validate(obj_in)
        db.add(db_obj)
        await db.flush()
        await db.refresh(db_obj)
        return db_obj

    async def update(self, db: AsyncSession, db_obj: T, obj_in: U) -> T:
        """Update an existing record."""
        db_obj.sqlmodel_update(obj_in.model_dump(exclude_unset=True))
        db.add(db_obj)
        await db.flush()
        await db.refresh(db_obj)
        return db_obj

    async def delete(self, db: AsyncSession, _id: int) -> bool:
        """Delete a record by its ID."""
        db_obj = await self.get(db, _id)
        if not db_obj:
            return False
        await db.delete(db_obj)
        return True

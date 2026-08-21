"""Training repository implementation."""

from typing import Optional

from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from app.models.training import Training
from app.repositories.base_repository import BaseRepository  

class TrainingRepository(BaseRepository):
    """Handles CRUD operations for training records."""

    def __init__(self):
        super().__init__(Training)

    async def get_by_title(self, db: AsyncSession, title: str) -> Optional[Training]:
        """Return a training record by title."""
        statement = select(Training).where(Training.title == title)
        result = await db.execute(statement)
        return result.scalars().first()


training_repository = TrainingRepository()
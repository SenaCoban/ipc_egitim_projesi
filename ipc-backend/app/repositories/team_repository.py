"""Team repository implementation."""

from typing import List, Optional

from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from app.models.team import Team
from app.repositories.base_repository import BaseRepository
from app.schemas.team.team_create import TeamCreate
from app.schemas.team.team_update import TeamUpdate


class TeamRepository(BaseRepository[Team, TeamCreate, TeamUpdate]):
    """Handles database operations for teams."""

    def __init__(self):
        super().__init__(Team)

    async def get_by_inka_ekip_id(self, db: AsyncSession, inka_ekip_id: int) -> Optional[Team]:
        """Get team by INKA ekip_id."""
        result = await db.execute(select(Team).where(Team.inka_ekip_id == inka_ekip_id))
        return result.scalars().first()

    async def get_multi(
        self,
        db: AsyncSession,
        skip: int = 0,
        limit: int = 100,
        department_id: Optional[int] = None,
    ) -> List[Team]:
        """Return teams, optionally filtered by department."""
        statement = select(Team)
        if department_id is not None:
            statement = statement.where(Team.department_id == department_id)

        statement = statement.order_by(Team.id).offset(skip).limit(limit)
        result = await db.execute(statement)
        return list(result.scalars().all())


team_repository = TeamRepository()

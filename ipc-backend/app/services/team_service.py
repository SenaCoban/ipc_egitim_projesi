"""Team service layer."""

from typing import List, Optional

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.team import Team
from app.repositories.team_repository import team_repository


async def get_teams(
    db: AsyncSession,
    skip: int = 0,
    limit: int = 100,
    department_id: Optional[int] = None,
) -> List[Team]:
    """Return teams for frontend dropdowns and filters."""
    return await team_repository.get_multi(
        db,
        skip=skip,
        limit=limit,
        department_id=department_id,
    )


async def get_team(db: AsyncSession, team_id: int) -> Optional[Team]:
    """Return a single team by id."""
    return await team_repository.get(db, team_id)

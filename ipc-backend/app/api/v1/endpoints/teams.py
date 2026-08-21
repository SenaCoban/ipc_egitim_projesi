"""Team endpoints."""

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import _get_async_session
from app.schemas.team.team_response import TeamResponse
from app.services import team_service

router = APIRouter()


@router.get("", response_model=List[TeamResponse], status_code=status.HTTP_200_OK)
async def get_teams(
    db: AsyncSession = Depends(_get_async_session),
    department_id: Optional[int] = Query(default=None),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
):
    """List teams, optionally filtered by department id."""
    return await team_service.get_teams(
        db,
        skip=skip,
        limit=limit,
        department_id=department_id,
    )

@router.get("/inka-list", status_code=status.HTTP_200_OK)
async def get_inka_team_list(db: AsyncSession = Depends(_get_async_session)):
    """Return active INKA teams for pickers."""
    from sqlalchemy import text
    result = await db.execute(text("SELECT ekip_id, ekip FROM ik_Ekip WHERE bitis_tarihi IS NULL"))
    return [dict(row._mapping) for row in result.all()]

@router.get("/{team_id}", response_model=TeamResponse, status_code=status.HTTP_200_OK)
async def get_team(
    team_id: int,
    db: AsyncSession = Depends(_get_async_session),
):
    """Get a single team by id."""
    team = await team_service.get_team(db, team_id)
    if not team:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Team not found",
        )
    return team



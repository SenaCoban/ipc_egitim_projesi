"""User endpoints"""

import logging
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from app.core.database import _get_async_session
from app.schemas.user.user_create import UserCreate
from app.schemas.user.user_update import UserUpdate
from app.schemas.user.user_response import UserResponse
from app.models.user import User
from app.api.dependencies import get_current_user, get_role_context
from app.services import user_service
from app.repositories.user_repository import user_repository
from app.core.exceptions import (
    user_creation_exception,
    user_not_found_exception,
    user_not_authorized_exception,
)

router = APIRouter()
logger = logging.getLogger(__name__)


@router.post("/", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def create_user(
    user_in: UserCreate, db: AsyncSession = Depends(_get_async_session)
):
    """Create new user."""
    try:
        user = await user_service.create_user(db, user_in)
        return user
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("DATABASE ERROR while creating user: %s", exc)
        print("DATABASE ERROR:", str(exc))
        raise user_creation_exception() from exc


@router.get("", response_model=List[UserResponse])
async def get_users(
    db: AsyncSession = Depends(_get_async_session),
    include_inactive: bool = Query(False),
    department_id: int | None = Query(default=None),
    team_id: int | None = Query(default=None),
):
    """Get all users, optionally filtered by department or team."""
    return await user_service.get_all_users(
        db,
        include_inactive=include_inactive,
        department_id=department_id,
        team_id=team_id,
    )

@router.get("/inka-list", status_code=status.HTTP_200_OK)
async def get_inka_personnel_list(db: AsyncSession = Depends(_get_async_session)):
    """Return active INKA personnel for the assign-training picker."""
    result = await db.execute(text("SELECT per_id, ad || ' ' || soyad || ' (' || sicil_no || ')' AS adsoyad, sicil_no, sirket_unvani, bolum_id, ekip_id, e_posta FROM ik_per_m WHERE per_id != 0 AND ik_cal_durum(per_id) = 'H'"))
    return [dict(row._mapping) for row in result.all()]

@router.get("/me", response_model=UserResponse)
async def get_current_user_info(current_user=Depends(get_current_user)):
    """Get current authenticated user."""
    return {
        "id": current_user.id,
        "name": current_user.name,
        "surname": current_user.surname,
        "username": current_user.username,
        "email": current_user.email,
        "team_id": current_user.team_id,
        "ad_soyad": current_user.ad_soyad,
        "unvan": current_user.unvan,
        "is_active": current_user.is_active,
        **get_role_context(current_user),
    }


@router.get("/team/{team_id}", status_code=status.HTTP_200_OK)
async def get_by_team(
    team_id: int,
    db: AsyncSession = Depends(_get_async_session),
    include_inactive: bool = Query(False),
):
    """Get all users by team."""
    return await user_service.get_by_team(
        db, team_id, include_inactive=include_inactive
    )


@router.get("/{user_id}", response_model=UserResponse)
async def get_user(user_id: int, db: AsyncSession = Depends(_get_async_session)):
    """Get user by ID."""
    user = await user_service.get_user(db, user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="User not found"
        )
    return user


@router.patch("/{user_id}", response_model=UserResponse)
async def update_user(
    user_id: int,
    user_in: UserUpdate,
    db: AsyncSession = Depends(_get_async_session),
    current_user: User = Depends(get_current_user),
):
    """Update user."""

    if current_user.id != user_id:
        raise user_not_authorized_exception()

    user = await user_service.update_user(db, user_id, user_in)
    if not user:
        raise user_not_found_exception()
    return user


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_user(
    user_id: int,
    db: AsyncSession = Depends(_get_async_session),
    current_user: User = Depends(get_current_user),
):
    """Delete user."""
    if current_user.id != user_id:
        raise user_not_authorized_exception()

    deleted = await user_service.delete_user(db, user_id)
    if not deleted:
        raise user_not_found_exception()

@router.post("/sync-inka", status_code=status.HTTP_200_OK)
async def sync_users_from_inka(
    db: AsyncSession = Depends(_get_async_session),
):
    """Manually trigger a one-time sync of tracked users from INKA (IK_PER_M)."""
    return await user_repository.sync_from_inka(db)


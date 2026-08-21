"""Title-based training requirement endpoints."""

from typing import Any, List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from app.api.dependencies import require_role
from app.core.database import _get_async_session
from app.models.title_training_requirement import TitleTrainingRequirement

router = APIRouter()

@router.get(
    "",
    response_model=List[TitleTrainingRequirement],
    status_code=status.HTTP_200_OK,
)
async def get_title_training_requirements(
    db: AsyncSession = Depends(_get_async_session),
):
    """List all title-based training requirements."""
    result = await db.execute(select(TitleTrainingRequirement))
    return result.scalars().all()


@router.post(
    "",
    response_model=TitleTrainingRequirement,
    status_code=status.HTTP_201_CREATED,
)
async def create_title_training_requirement(
    requirement: TitleTrainingRequirement,
    db: AsyncSession = Depends(_get_async_session),
    current_user: Any = Depends(require_role("department_manager")),
):
    """Create a new title-based training requirement (managers and above only)."""
    requirement.id = None
    requirement.created_by_user_id = current_user.id

    db.add(requirement)
    await db.commit()
    await db.refresh(requirement)
    return requirement


@router.delete(
    "/{requirement_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_title_training_requirement(
    requirement_id: int,
    db: AsyncSession = Depends(_get_async_session),
    current_user: Any = Depends(require_role("department_manager")),
):
    """Delete a title-based training requirement."""
    obj = await db.get(TitleTrainingRequirement, requirement_id)

    if not obj:
        raise HTTPException(status_code=404, detail="Kayıt bulunamadı")

    await db.delete(obj)
    await db.commit()

    return None

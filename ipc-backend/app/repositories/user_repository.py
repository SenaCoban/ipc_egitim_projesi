"""User specific CRUD operations"""

from typing import Optional, List
from sqlalchemy import func, or_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select
from app.repositories.base_repository import BaseRepository
from sqlalchemy import func, or_, text
from app.models.user import User
from app.core.security import get_hash


class UserRepository(BaseRepository):
    """User-specific repository."""

    async def get_by_email(self, db: AsyncSession, email: str) -> Optional[User]:
        """Get user by email."""
        result = await db.execute(
            select(User).where(func.lower(User.email) == email.strip().lower())
        )
        return result.scalars().first()

    async def get_by_username(self, db: AsyncSession, username: str) -> Optional[User]:
        """Get user by username."""
        result = await db.execute(
            select(User).where(func.lower(User.username) == username.strip().lower())
        )
        return result.scalars().first()

    async def get_by_login_identifier(
        self, db: AsyncSession, identifier: str
    ) -> Optional[User]:
        """Get user by email or username using the value sent from the login form."""
        normalized_identifier = identifier.strip().lower()
        result = await db.execute(
            select(User).where(
                or_(
                    func.lower(User.email) == normalized_identifier,
                    func.lower(User.username) == normalized_identifier,
                )
            )
        )
        return result.scalars().first()

    async def get_active(self, db: AsyncSession) -> List[User]:
        """Get active users only."""
        result = await db.execute(select(User).where(User.is_active == 1))
        return list(result.scalars().all())

    async def is_active(self, db: AsyncSession, user_id: int) -> bool:
        """Check if user is active."""
        user = await self.get(db, user_id)
        return user.is_active if user else False

    async def get_by_team(
        self, db: AsyncSession, team_id: int, include_inactive: bool = False
    ) -> List[User]:
        """Get all users by team id."""
        statement = select(User).where(User.team_id == team_id)
        if not include_inactive:
            statement = statement.where(User.is_active == 1)
        result = await db.execute(statement)
        return list(result.scalars().all())

    async def get_by_inka_per_id(self, db: AsyncSession, inka_per_id: int) -> Optional[User]:
        """Get user by INKA per_id."""
        result = await db.execute(select(User).where(User.inka_per_id == inka_per_id))
        return result.scalars().first()

    async def get_by_ids(self, db: AsyncSession, ids: List[int]) -> List[User]:
        """Get users by a list of ids."""
        if not ids:
            return []
        result = await db.execute(select(User).where(User.id.in_(ids)))
        return list(result.scalars().all())

    async def get_by_team_ids(self, db: AsyncSession, team_ids: List[int]) -> List[User]:
        """Get users belonging to any of the given team ids."""
        if not team_ids:
            return []
        result = await db.execute(select(User).where(User.team_id.in_(team_ids)))
        return list(result.scalars().all())

    async def get_by_department_ids(self, db: AsyncSession, department_ids: List[int]) -> List[User]:
        """Get users whose team belongs to any of the given department ids."""
        if not department_ids:
            return []
        from app.models.team import Team
        result = await db.execute(
            select(User)
            .join(Team, User.team_id == Team.id)
            .where(Team.department_id.in_(department_ids))
        )
        return list(result.scalars().all())

    async def sync_from_inka(self, db: AsyncSession) -> dict:
        """Upsert tracked users from INKA ik_per_m, skipping rows that violate constraints."""
        from sqlalchemy.exc import IntegrityError
        from app.models.team import Team
        rows = (await db.execute(text(
            "SELECT per_id, ad, soyad, sicil_no, sirket_unvani, ekip_id, e_posta "
            "FROM ik_per_m WHERE per_id != 0 AND ik_cal_durum(per_id) = 'H'"
        ))).all()
        synced, skipped, failed = 0, 0, 0
        for row in rows:
            if not row.e_posta:
                skipped += 1
                continue
            team = (await db.execute(
                select(Team).where(Team.inka_ekip_id == row.ekip_id)
            )).scalars().first()
            existing = await self.get_by_inka_per_id(db, row.per_id)
            try:
                async with db.begin_nested():
                    if existing:
                        existing.team_id = team.id if team else None
                        existing.email = row.e_posta
                        db.add(existing)
                    else:
                        db.add(User(
                            name=row.ad, surname=row.soyad,
                            ad_soyad=f"{row.ad} {row.soyad}",
                            unvan=row.sirket_unvani or "",
                            username=str(row.sicil_no),
                            hashed_password=get_hash(str(row.sicil_no)),
                            email=row.e_posta,
                            team_id=team.id if team else None,
                            inka_per_id=row.per_id,
                        ))
                    await db.flush()
                synced += 1
            except IntegrityError:
                failed += 1
        await db.commit()
        return {"synced": synced, "skipped_no_email": skipped, "failed_conflicts": failed}
user_repository = UserRepository(User)

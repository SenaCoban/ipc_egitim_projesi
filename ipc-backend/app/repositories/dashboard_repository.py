"""Dashboard and analytics repository layer."""

from __future__ import annotations

import calendar
import csv
import io
from datetime import datetime
from typing import Any, Dict, List, Optional

from sqlalchemy import and_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import func, select

from app.models.department import Department
from app.models.team import Team
from app.models.training import Training
from app.models.training_history import TrainingHistory
from app.models.user import User
from app.repositories.base_repository import BaseRepository

STATUS_LABELS = {
    "passed": "Geçerli",
    "failed": "Almadı",
    "failed:first": "Almadı",
    "failed:retry": "Geçersiz / Yenileme Gerekli",
    "expired": "Geçersiz / Yenileme Gerekli",
    "not_taken": "Almadı",
}

class DashboardRepository(BaseRepository[TrainingHistory, TrainingHistory, TrainingHistory]):
    """Repository for dashboard KPIs, drill-down analytics, and CSV export."""

    def __init__(self):
        super().__init__(TrainingHistory)

    def _latest_history_subquery(self):
        return (
            select(
                TrainingHistory.user_id.label("user_id"),
                TrainingHistory.training_id.label("training_id"),
                func.max(TrainingHistory.created_at).label("latest_created_at"),
            )
            .group_by(TrainingHistory.user_id, TrainingHistory.training_id)
            .subquery()
        )

    def _join_latest_attempts(self, statement, latest_history):
        return statement.outerjoin(  
            latest_history,
            and_(
                TrainingHistory.user_id == latest_history.c.user_id,
                TrainingHistory.training_id == latest_history.c.training_id,
                TrainingHistory.created_at == latest_history.c.latest_created_at,
            ),
        )

    @staticmethod
    def _add_months(value: Optional[datetime], months: int) -> Optional[datetime]:
        if value is None:
            return None
        month_index = value.month - 1 + months
        year = value.year + month_index // 12
        month = month_index % 12 + 1
        day = min(value.day, calendar.monthrange(year, month)[1])
        return value.replace(year=year, month=month, day=day)

    @classmethod
    def _expiry_date(
        cls,
        created_at: Optional[datetime],
        status: str,
        validity_months: int,
    ) -> Optional[datetime]:
        if status != "passed":
            return None
        return cls._add_months(created_at, validity_months)

    @classmethod
    def _visible_status(
        cls,
        created_at: Optional[datetime],
        status: str,
        validity_months: int,
        reference_date: Optional[datetime] = None,
    ) -> str:
        if status != "passed":
            return status
        expiry_date = cls._expiry_date(created_at, status, validity_months)
        if expiry_date and expiry_date < (reference_date or datetime.utcnow()):
            return "expired"
        return status

    async def get_completion_percentage_by_training(
        self,
        db: AsyncSession,
    ) -> List[Dict[str, Any]]:
        """Return completion percentage per training using the latest visible status."""
        latest_history = self._latest_history_subquery()
        statement = self._join_latest_attempts(
            select(
                Training.title.label("training_name"),
                Training.validity_months.label("validity_months"),
                TrainingHistory.status.label("status"),
                TrainingHistory.created_at.label("created_at"),
            ),
            latest_history,
        )
        statement = (
            statement.join(Training, Training.id == TrainingHistory.training_id)
            .join(User, User.id == TrainingHistory.user_id)
            .where(User.is_active == 1)
            .order_by(Training.title)
        )

        result = await db.execute(statement)
        grouped: dict[str, dict[str, int]] = {}
        for row in result.all():
            status = self._visible_status(
                row.created_at,
                row.status,
                int(row.validity_months or 24),
            )
            bucket = grouped.setdefault(
                row.training_name,
                {"passed": 0, "failed": 0, "expired": 0, "not_taken": 0},
            )
            if status == "passed":
                bucket["passed"] += 1
            elif status in {"failed", "failed:first", "failed:retry"}:
                bucket["failed"] += 1
            elif status == "expired":
                bucket["expired"] += 1
            else:
                bucket["not_taken"] += 1

        rows: List[Dict[str, Any]] = []
        for training_name, counts in sorted(grouped.items()):
            passed = counts["passed"]
            failed = counts["failed"]
            expired = counts["expired"]
            not_taken = counts["not_taken"]
            denominator = passed + failed + expired + not_taken
            percentage = round((passed / denominator) * 100, 2) if denominator else 0.0
            rows.append(
                {
                    "training_name": training_name,
                    "passed": passed,
                    "failed": failed,
                    "expired": expired,
                    "not_taken": not_taken,
                    "completion_percentage": percentage,
                }
            )
        return rows

    async def get_department_status_breakdown(
        self,
        db: AsyncSession,
    ) -> List[Dict[str, Any]]:
        """Get per-department active user counts grouped by latest training status."""
        latest_history = self._latest_history_subquery()

        statement = (
            select(
                Department.name.label("department_name"),
                User.id.label("user_id"),
                Training.validity_months.label("validity_months"),
                TrainingHistory.status.label("status"),
                TrainingHistory.created_at.label("created_at"),
            )
            .select_from(Department)
            .join(Team, Team.department_id == Department.id, isouter=True)
            .join(User, and_(User.team_id == Team.id, User.is_active == 1), isouter=True)
            .outerjoin(
                latest_history,
                and_(
                    latest_history.c.user_id == User.id,
                ),
            )
            .outerjoin(
                TrainingHistory,
                and_(
                    TrainingHistory.user_id == latest_history.c.user_id,
                    TrainingHistory.training_id == latest_history.c.training_id,
                    TrainingHistory.created_at == latest_history.c.latest_created_at,
                ),
            )
            .outerjoin(Training, Training.id == TrainingHistory.training_id)
            .order_by(Department.name)
        )

        result = await db.execute(statement)
        grouped: dict[str, dict[str, Any]] = {}
        for row in result.all():
            status = self._visible_status(
                row.created_at,
                row.status,
                int(row.validity_months or 24),
            )
            bucket = grouped.setdefault(
                row.department_name,
                {
                    "user_ids": set(),
                    "passed": 0,
                    "failed": 0,
                    "expired": 0,
                    "not_taken": 0,
                },
            )

            if row.user_id is None:
                # Outer-join produced this row because the department (or one of
                # its teams) has no active user at all — not a real person, so it
                # must not inflate total_users or not_taken.
                continue

            bucket["user_ids"].add(row.user_id)
            if status == "passed":
                bucket["passed"] += 1
            elif status in {"failed", "failed:first", "failed:retry"}:
                bucket["failed"] += 1
            elif status == "expired":
                bucket["expired"] += 1
            else:
                # `status` is None whenever the user has no TrainingHistory row at
                # all (no attempt ever made) — _visible_status() returns the raw
                # value it was given in that case, so it is never literally the
                # string "not_taken". Using `else` (instead of comparing against
                # that string) ensures these users are actually counted instead
                # of silently vanishing from every bucket, which is what was
                # collapsing entire departments to a 0/undefined rate.
                bucket["not_taken"] += 1

        return [
            {
                "department_name": department_name,
                "total_users": len(values["user_ids"]),
                "passed": values["passed"],
                "failed": values["failed"],
                "expired": values["expired"],
                "not_taken": values["not_taken"],
            }
            for department_name, values in sorted(grouped.items())
        ]

    async def get_active_trainings(
        self,
        db: AsyncSession,
    ) -> List[Dict[str, Any]]:
        """Return trainings directly from the training table, including planned rows."""
        statement = (
            select(
                Training.id.label("id"),
                Training.title.label("title"),
                Training.validity_months.label("validity_months"),
                Training.created_at.label("created_at"),
            )
            .order_by(Training.id)
        )

        result = await db.execute(statement)
        return [
            {
                "id": row.id,
                "title": row.title,
                "validity_months": row.validity_months,
                "created_at": row.created_at,
            }
            for row in result.all()
        ]

    async def get_general_trainings_dataset(
        self,
        db: AsyncSession,
        training_name: Optional[str] = None,
        status: Optional[str] = None,
        department: Optional[str] = None,
        team: Optional[str] = None,
        username: Optional[str] = None,
        include_inactive: bool = False,
    ) -> List[Dict[str, Any]]:
        """Return the latest General Trainings dataset with filtering rules."""
        statement = (
            select(
                TrainingHistory.id.label("history_id"),
                User.ad_soyad.label("personel"),
                User.inka_per_id.label("inka_per_id"),
                User.unvan.label("unvan"),
                Department.name.label("bolum"),
                Team.name.label("takim"),
                Training.title.label("egitim"),
                Training.validity_months.label("validity_months"),
                TrainingHistory.status.label("durum"),
                TrainingHistory.created_at.label("son_tarih"),
                TrainingHistory.attempt.label("deneme_sayisi"),
            )
            .select_from(User)
            .outerjoin(Team, User.team_id == Team.id)
            .outerjoin(Department, Team.department_id == Department.id)
            .outerjoin(TrainingHistory, TrainingHistory.user_id == User.id)
            .outerjoin(Training, and_(Training.id == TrainingHistory.training_id, TrainingHistory.training_id.isnot(None)))
            .order_by(User.ad_soyad)
        )

        if not include_inactive:
            statement = statement.where(User.is_active == 1)
        if training_name:
            statement = statement.where(
                func.lower(Training.title).like(f"%{training_name.lower()}%")
            )
        if department:
            statement = statement.where(
                func.lower(Department.name).like(f"%{department.lower()}%")
            )
        if team:
            statement = statement.where(func.lower(Team.name).like(f"%{team.lower()}%"))
        if username:
            statement = statement.where(
                func.lower(User.ad_soyad).like(f"%{username.lower()}%")
            )

        result = await db.execute(statement)
        rows = []
        for row in result.all():
            if row.durum is None:
                visible_status = "not_taken"
                expiry_date = None
            else:
                visible_status = self._visible_status(
                    row.son_tarih,
                    row.durum,
                    int(row.validity_months or 24),
                )
                expiry_date = self._expiry_date(
                    row.son_tarih,
                    row.durum,
                    int(row.validity_months or 24),
                )
            if status and visible_status.lower() != status.lower():
                continue
            rows.append(
                {
                    "id": row.history_id,
                    "Personel": row.personel,
                    "inka_per_id": row.inka_per_id,
                    "Ünvan": row.unvan,
                    "Bölüm": row.bolum,
                    "Takım": row.takim,
                    "Eğitim": row.egitim,
                    "Durum": visible_status,
                    "Son Tarih": row.son_tarih,
                    "Geçerlilik Bitiş Tarihi": expiry_date,
                    "Deneme Sayısı": row.deneme_sayisi,
                }
            )
        return rows

    async def get_training_history_records(self, db: AsyncSession, include_inactive: bool = False) -> List[Dict[str, Any]]:
        statement = select(TrainingHistory.id.label("id"), User.id.label("user_id"), User.ad_soyad.label("personel"), User.unvan.label("unvan"), Department.name.label("bolum"), Team.name.label("takim"), Training.title.label("egitim"), Training.validity_months.label("validity_months"), TrainingHistory.status.label("durum"), TrainingHistory.created_at.label("son_tarih"), TrainingHistory.exam_note.label("puan"), TrainingHistory.attempt.label("deneme_no")).join(User, User.id == TrainingHistory.user_id).join(Team, User.team_id == Team.id).join(Department, Team.department_id == Department.id).join(Training, TrainingHistory.training_id == Training.id).order_by(TrainingHistory.created_at)
        if not include_inactive:
            statement = statement.where(User.is_active == 1)
        result = await db.execute(statement)
        rows = []
        for row in result.all():
            expiry_date = self._expiry_date(row.son_tarih, row.durum, int(row.validity_months or 24))
            rows.append({"id": row.id, "user_id": row.user_id, "Personel": row.personel, "Ünvan": row.unvan, "Bölüm": row.bolum, "Takım": row.takim, "Eğitim": row.egitim, "Durum": row.durum, "Son Tarih": row.son_tarih, "Geçerlilik Bitiş Tarihi": expiry_date, "exam_note": row.puan, "attempt": row.deneme_no})
        return rows
        
    async def export_general_trainings_csv(
        self,
        db: AsyncSession,
        training_name: Optional[str] = None,
        status: Optional[str] = None,
        department: Optional[str] = None,
        team: Optional[str] = None,
        username: Optional[str] = None,
        include_inactive: bool = False,
    ) -> str:
        """Stream a filtered general-training dataset into a UTF-8 BOM CSV string."""
        rows = await self.get_general_trainings_dataset(
            db=db,
            training_name=training_name,
            status=status,
            department=department,
            team=team,
            username=username,
            include_inactive=include_inactive,
        )

        fieldnames = [
            "Personel",
            "Ünvan",
            "Bölüm",
            "Takım",
            "Eğitim",
            "Durum",
            "Son Tarih",
            "Geçerlilik Bitiş Tarihi",
            "Deneme Sayısı",
        ]
        output = io.StringIO()
        writer = csv.DictWriter(
            output,
            fieldnames=fieldnames,
            extrasaction="ignore",
            lineterminator="\n",
        )
        writer.writeheader()
        for row in rows:
            csv_row = dict(row)
            csv_row["Durum"] = STATUS_LABELS.get(row["Durum"], row["Durum"])
            if csv_row["Son Tarih"]:
                csv_row["Son Tarih"] = csv_row["Son Tarih"].strftime("%d.%m.%Y")
            if csv_row["Geçerlilik Bitiş Tarihi"]:
                csv_row["Geçerlilik Bitiş Tarihi"] = csv_row["Geçerlilik Bitiş Tarihi"].strftime("%d.%m.%Y")
            writer.writerow(csv_row)

        content = output.getvalue()
        return "\ufeff" + content


dashboard_repository = DashboardRepository()
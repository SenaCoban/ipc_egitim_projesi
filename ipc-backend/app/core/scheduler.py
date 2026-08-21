"""Thin scheduler coordinator for reminder and summary mail jobs."""

from __future__ import annotations

import asyncio
from datetime import datetime, timedelta
from typing import Optional

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import async_session
from app.services.mail_service import mail_service
from app.repositories.training_history.training_history_repository import (
    training_history_repository,
)
from app.repositories.department_repository import department_repository
from app.repositories.user_repository import user_repository


class SchedulerService:
    """Coordinate reminder and weekly summary jobs without embedding business logic in startup."""

    def __init__(self) -> None:
        self._task: Optional[asyncio.Task[None]] = None
        self._stop_event = asyncio.Event()

    async def start(self) -> None:
        """Start the scheduler loop."""
        if self._task and not self._task.done():
            return
        self._task = asyncio.create_task(self._run_loop())

    async def stop(self) -> None:
        """Stop the scheduler loop gracefully."""
        self._stop_event.set()
        if self._task and not self._task.done():
            await self._task

    async def _run_loop(self) -> None:
        """Run daily and weekly jobs while the app is alive."""
        while not self._stop_event.is_set():
            now = datetime.utcnow()
            next_run = self._next_run_time(now)
            wait_seconds = max(0, (next_run - now).total_seconds())
            try:
                await asyncio.wait_for(self._stop_event.wait(), timeout=wait_seconds)
            except asyncio.TimeoutError:
                pass

            if self._stop_event.is_set():
                break

            if self._should_run_daily(now):
                await self._run_daily_expiry_check()
                await self._run_daily_onboarding_check()
                await self._run_nightly_inka_sync()
            if self._should_run_weekly(now):
                await self._run_weekly_summary()
            if self._should_run_hourly(now):
                await self._run_hourly_inka_sync()

    def _next_run_time(self, now: datetime) -> datetime:
        """Wake up at the top of every hour so hourly/daily/weekly checks can fire."""
        candidate = (now + timedelta(hours=1)).replace(minute=0, second=0, microsecond=0)
        return candidate

    def _should_run_daily(self, now: datetime) -> bool:
        """Run the daily task at 08:00."""
        return now.hour == 8 and now.minute == 0 and now.second < 5

    def _should_run_weekly(self, now: datetime) -> bool:
        """Run the weekly task every Monday morning."""
        return now.weekday() == 0 and now.hour == 8 and now.minute == 0 and now.second < 5
    
    def _should_run_hourly(self, now: datetime) -> bool:
        """Run the hourly INKA delta sync at every hour except 08:00 (covered by nightly sync)."""
        return now.hour != 8 and now.minute == 0 and now.second < 5

    async def _run_daily_expiry_check(self) -> None:
        """Find passed trainings nearing expiry and send reminder emails."""
        async with async_session() as session:
            await self._send_expiry_reminders(session)

    async def _run_daily_onboarding_check(self) -> None:
        """Find employees whose 6-month training deadline has arrived and notify them."""
        async with async_session() as session:
            await self._send_onboarding_training_reminders(session)

    async def _run_weekly_summary(self) -> None:
        """Aggregate missing training data and send weekly manager summaries."""
        async with async_session() as session:
            await self._send_weekly_manager_summary(session)

    async def _run_nightly_inka_sync(self) -> None:
        """Full nightly sync of departments and users from INKA."""
        async with async_session() as session:
            await department_repository.sync_from_inka(session)
        async with async_session() as session:
            await user_repository.sync_from_inka(session)

    async def _run_hourly_inka_sync(self) -> None:
        """Hourly delta sync of departments and users from INKA (same logic, lighter cadence)."""
        async with async_session() as session:
            await department_repository.sync_from_inka(session)
        async with async_session() as session:
            await user_repository.sync_from_inka(session)

    async def _send_onboarding_training_reminders(self, session: AsyncSession) -> None:
        """Notify employees who reached their 6-month mandatory training deadline."""
        from sqlalchemy import text
        cutoff_date = (datetime.utcnow() - timedelta(days=182)).date()
        result = await session.execute(
            text(
                "SELECT per_id, ad || ' ' || soyad AS adsoyad, e_posta, "
                "ik_gun_bul_yeni(per_id) AS ise_giris_tarihi "
                "FROM ik_per_m WHERE per_id != 0 AND ik_cal_durum(per_id) = 'H'"
            )
        )
        rows = result.all()
        for row in rows:
            if not row.ise_giris_tarihi or row.ise_giris_tarihi.date() != cutoff_date:
                continue
            if not row.e_posta:
                continue
            await mail_service.send_expiry_reminder(
                to_email=row.e_posta,
                ad_soyad=row.adsoyad,
                egitim_ad="Zorunlu IPC Eğitimi",
                son_tarih="İşe giriş tarihinizin 6. ayı doldu",
            )

    async def _send_expiry_reminders(self, session: AsyncSession) -> None:
        """Send reminder emails to affected users, their managers, and chief technicians."""
        expiring = await training_history_repository.get_expiring_histories(session)
        for item in expiring:
            user = item["user"]
            training = item["training"]
            if not user or not training:
                continue
            await mail_service.send_expiry_reminder(
                to_email=user.email,
                ad_soyad=user.ad_soyad,
                egitim_ad=training.title,
                son_tarih=item["expiry_date"].strftime("%d.%m.%Y"),
            )
            for recipient in self._configured_recipients("IPC_TRAINING_RESPONSIBLE_EMAILS"):
                await mail_service.send_expiry_reminder(
                    to_email=recipient,
                    ad_soyad=user.ad_soyad,
                    egitim_ad=training.title,
                    son_tarih=item["expiry_date"].strftime("%d.%m.%Y"),
                )

    async def _send_weekly_manager_summary(self, session: AsyncSession) -> None:
        """Build and send the weekly summary report to department managers."""
        items = await training_history_repository.get_weekly_summary_items(session)
        grouped: dict[str, list[dict]] = {}
        for item in items:
            department = item["department"]
            key = department.name if department else "Genel"
            grouped.setdefault(key, []).append(
                {
                    "ad_soyad": item["user"].ad_soyad,
                    "egitim_ad": item["training"].title,
                }
            )

        for department_name, employee_items in grouped.items():
            for recipient in self._configured_recipients("MANAGER_SUMMARY_EMAILS"):
                await mail_service.send_manager_summary(
                    to_email=recipient,
                    department_name=department_name,
                    employees=employee_items,
                )

    def _configured_recipients(self, setting_name: str) -> list[str]:
        raw_value = getattr(settings, setting_name, "")
        if not raw_value:
            return []
        return [email.strip() for email in str(raw_value).split(",") if email.strip()]


scheduler_service = SchedulerService()

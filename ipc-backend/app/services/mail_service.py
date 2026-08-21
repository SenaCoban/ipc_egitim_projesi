"""Advanced mail service for training notifications and reports."""

from __future__ import annotations

import asyncio
import logging
import smtplib
from email.message import EmailMessage
from pathlib import Path
from typing import Any, Mapping, Sequence

from app.core.config import settings

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import apex_async_engine

logger = logging.getLogger(__name__)


class MailService:
    """Asynchronous mail service with mock console support and SMTP readiness."""

    def __init__(self) -> None:
        self.backend = getattr(settings, "MAIL_BACKEND", "console").lower()
        self.from_email = getattr(settings, "MAIL_FROM", "no-reply@example.com")
        self.smtp_host = getattr(settings, "MAIL_HOST", "localhost")
        self.smtp_port = int(getattr(settings, "MAIL_PORT", 1025))
        self.smtp_username = getattr(settings, "MAIL_USERNAME", "")
        self.smtp_password = getattr(settings, "MAIL_PASSWORD", "")
        self.smtp_use_tls = bool(getattr(settings, "MAIL_USE_TLS", False))

    def _load_template(self, template_name: str, fallback: str) -> str:
        """Load an HTML/plain-text template from a file if available, else use a built-in fallback."""
        template_path = getattr(settings, "MAIL_TEMPLATE_DIR", None)
        if template_path:
            path = Path(template_path) / f"{template_name}.html"
            if path.exists():
                return path.read_text(encoding="utf-8")
        return fallback

    def _render_template(self, template: str, placeholders: Mapping[str, Any]) -> str:
        """Replace placeholders such as {ad_soyad} with provided values."""
        rendered = template
        for key, value in placeholders.items():
            val_str = str(value or "")
            if "localhost:3000" in val_str:
                val_str = val_str.replace("localhost:3000", "localhost:5173")
            rendered = rendered.replace("{" + key + "}", val_str)
        return rendered

    def _build_template_registry(self) -> dict[str, str]:
        """Return the built-in template registry for the supported notification types."""
        return {
            "training_announcement": self._load_template(
                "training_announcement",
                """<h2>[Karel IPC Portal] Yeni Eğitim Planlaması ve Erişim Linki</h2>
<p>Sayın İlgili,</p>
<p>Karel IPC Eğitim Portalı üzerinden yeni bir eğitim planlaması yapılmıştır. Detaylar ve katılım bilgileriniz aşağıda yer almaktadır.</p>
<p><b>Eğitim Adı:</b> {egitim_ad}</p>
<p><b>Tarih Aralığı:</b> {tarih_araligi}</p>
<p>Erişim bağlantısı: <a href="{link}">{link}</a></p>
<p>{qr_png}</p>
""",
            ),
            "training_cancellation": self._load_template(
                "training_cancellation",
                """<h2>[Karel IPC Portal] Eğitim İptal Bildirimi</h2>
<p>Sayın İlgili,</p>
<p>{ad_soyad} {tarih_araligi} tarihlerinde yapılması planlanan {egitim_ad} eğitiminiz iptal edilmiştir.</p>
""",
            ),
            "expiry_reminder": self._load_template(
                "expiry_reminder",
                """<h2>Eğitim Yenileme Hatırlatması</h2>
<p>Merhaba {ad_soyad},</p>
<p>{egitim_ad} eğitiminizin geçerlilik süresi {son_tarih} tarihinde doluyor.</p>
<p>Yenileme eğitimi planlamanız gerekmektedir.</p>
""",
            ),
            "manager_summary": self._load_template(
                "manager_summary",
                """<h2>Haftalık Eğitim Durum Raporu - {department_name}</h2>
<p>Aşağıdaki personeller zorunlu eğitimlerini henüz tamamlamamış veya yenilememiştir:</p>
<ul>{employee_rows}</ul>
""",
            ),
            "result_notification": self._load_template(
                "result_notification",
                """<h2>Eğitim Sonuç Bildirimi</h2>
<p>Merhaba {ad_soyad},</p>
<p>{egitim_ad} eğitimi için durumunuz: {durum}</p>
<p>Son tarih: {son_tarih}</p>
""",
            ),
            "certificate_notification": self._load_template(
                "certificate_notification",
                """<h2>Tebrikler {ad_soyad}!</h2>
<p>{egitim_ad} eğitimini başarıyla tamamladınız.</p>
<p><b>Sınav Notunuz:</b> {exam_note}</p>
<p><b>Geçerlilik Tarihi:</b> {son_tarih}</p>
<p>Sertifikanızı indirmek için bağlantıya tıklayabilirsiniz: <a href="{link}">Sertifikayı İndir</a></p>
<p>{qr_png}</p>
""",
            ),
        }

    async def send_training_announcement(
        self,
        to_email: str | Sequence[str],
        ad_soyad: str,
        egitim_ad: str,
        tarih_araligi: str = "",
        link: str = "http://localhost:5173/",
        qr_png: str = "",
    ) -> None:
        """Send a training announcement email."""
        template = self._build_template_registry()["training_announcement"]
        body = self._render_template(
            template,
            {
                "ad_soyad": ad_soyad,
                "egitim_ad": egitim_ad,
                "tarih_araligi": tarih_araligi,
                "link": link,
                "qr_png": qr_png,
            },
        )
        await self._send_mail(
            to_email=to_email,
            subject="[Karel IPC Portal] Yeni Eğitim Planlaması ve Erişim Linki",
            body=body,
        )

    async def send_training_cancellation(
        self,
        to_email: str | Sequence[str],
        ad_soyad: str,
        egitim_ad: str,
        tarih_araligi: str,
    ) -> None:
        """Send a training cancellation email matching the preview design."""
        template = self._build_template_registry()["training_cancellation"]
        body = self._render_template(
            template,
            {
                "ad_soyad": ad_soyad,
                "egitim_ad": egitim_ad,
                "tarih_araligi": tarih_araligi,
            },
        )
        await self._send_mail(
            to_email=to_email,
            subject="[Karel IPC Portal] Eğitim İptal Bildirimi",
            body=body,
        )

    async def send_expiry_reminder(
        self,
        to_email: str | Sequence[str],
        ad_soyad: str,
        egitim_ad: str,
        son_tarih: str,
    ) -> None:
        """Send an expiry or renewal reminder email."""
        template = self._build_template_registry()["expiry_reminder"]
        body = self._render_template(
            template,
            {
                "ad_soyad": ad_soyad,
                "egitim_ad": egitim_ad,
                "son_tarih": son_tarih,
            },
        )
        await self._send_mail(
            to_email=to_email,
            subject=f"{egitim_ad} Eğitiminizin Süresi Dolmak Üzere",
            body=body,
        )

    async def send_manager_summary(
        self,
        to_email: str | Sequence[str],
        employees: Sequence[Mapping[str, Any]],
        department_name: str = "Genel",
    ) -> None:
        """Send a weekly manager summary email with a list of employees missing mandatory courses."""
        employee_rows = "".join(
            f"<li>{item.get('ad_soyad', '-')} - {item.get('egitim_ad', '-')}</li>"
            for item in employees
        )
        template = self._build_template_registry()["manager_summary"]
        body = self._render_template(
            template,
            {
                "department_name": department_name,
                "employee_rows": employee_rows,
            },
        )
        await self._send_mail(
            to_email=to_email,
            subject=f"Haftalık Eğitim Durum Raporu - {department_name}",
            body=body,
        )

    async def send_result_notification(
        self,
        to_email: str | Sequence[str],
        ad_soyad: str,
        egitim_ad: str,
        durum: str,
        son_tarih: str | None = None,
    ) -> None:
        """Send a passed/failed training result notification email."""
        template = self._build_template_registry()["result_notification"]
        body = self._render_template(
            template,
            {
                "ad_soyad": ad_soyad,
                "egitim_ad": egitim_ad,
                "durum": durum,
                "son_tarih": son_tarih or "",
            },
        )
        await self._send_mail(
            to_email=to_email,
            subject=f"{egitim_ad} Eğitimi - Sonuç: {durum}",
            body=body,
        )

    async def send_certificate_notification(
        self,
        to_email: str | Sequence[str],
        ad_soyad: str,
        egitim_ad: str,
        exam_note: str,
        son_tarih: str,
        link: str = "http://localhost:5173/",
        qr_png: str = "",
    ) -> None:
        """Send a training certificate notification email."""
        template = self._build_template_registry()["certificate_notification"]
        body = self._render_template(
            template,
            {
                "ad_soyad": ad_soyad,
                "egitim_ad": egitim_ad,
                "exam_note": exam_note,
                "son_tarih": son_tarih or "-",
                "link": link,
                "qr_png": qr_png,
            },
        )
        await self._send_mail(
            to_email=to_email,
            subject=f"{egitim_ad} Eğitimi Başarı ve Sertifika Bildirimi",
            body=body,
        )

    async def _send_mail(self, to_email: str | Sequence[str], subject: str, body: str) -> None:
        """Send a mail via the APEX stored procedure (XXIPC_MAIL_GONDERME_TEST)."""
        try:
            await self._send_via_apex_procedure(to_email, subject, body)
        except Exception as e:
            logger.error("APEX mail gönderme hatası: %s", str(e))

    async def _send_via_apex_procedure(self, to_email: str | Sequence[str], subject: str, body: str) -> None:
        """Send mail by calling XXIPC_MAIL_GONDERME_TEST on the APEX (apxtest) database."""
        if isinstance(to_email, (list, tuple, set)):
            to_str = ", ".join(to_email)
        else:
            to_str = str(to_email)

        async with AsyncSession(apex_async_engine) as session:
            await session.execute(
                text(
                    """
                    BEGIN
                        XXIPC_MAIL_GONDERME_TEST(
                            p_to        => :p_to,
                            p_from      => :p_from,
                            p_subject   => :p_subject,
                            p_body_html => :p_body_html
                        );
                    END;
                    """
                ),
                {
                    "p_to": to_str,
                    "p_from": self.from_email,
                    "p_subject": subject,
                    "p_body_html": body,
                },
            )
            await session.commit()
        logger.info("APEX prosedürü ile mail gönderildi -> To: %s", to_str)

    def _send_via_smtp(self, to_email: str | Sequence[str], subject: str, body: str) -> None:
        """Send a mail message using SMTP when configured."""
        message = EmailMessage()
        message["Subject"] = subject
        message["From"] = self.from_email

        if isinstance(to_email, (list, tuple, set)):
            to_str = ", ".join(to_email)
        else:
            to_str = str(to_email)

        message["To"] = to_str
        message.set_content(body, subtype="html")

        try:
            logger.info("SMTP üzerinden mail gönderiliyor -> Host: %s, Port: %s, To: %s", self.smtp_host, self.smtp_port, to_str)
            with smtplib.SMTP(self.smtp_host, self.smtp_port, timeout=5) as smtp_server:
                if self.smtp_use_tls:
                    smtp_server.starttls()
                if self.smtp_username and self.smtp_password:
                    smtp_server.login(self.smtp_username, self.smtp_password)
                smtp_server.send_message(message)
            logger.info("Mail başarıyla gönderildi!")
        except Exception as e:
            logger.error("SMTP mail gönderme zaman aşımı/hatası (Uygulama çalışmaya devam ediyor): %s", str(e))


mail_service = MailService()
"""Certificate generation service for passed training records."""

from __future__ import annotations

from datetime import datetime
from typing import Optional

from app.models.training import Training
from app.models.training_history import TrainingHistory
from app.models.user import User
from app.services.training_history_service import calculate_expiry_date


async def generate_certificate_bytes(
    history: TrainingHistory,
    user: User,
    training: Training,
) -> bytes:
    """Generate a downloadable certificate PDF for a passed training record."""
    if not _is_passed_status(history.status):
        raise ValueError("Certificate generation is only allowed for passed training records.")

    if not user or not training:
        raise ValueError("User and training context are required to generate a certificate.")

    completion_date = history.created_at or datetime.utcnow()
    expiry_date = calculate_expiry_date(
        completion_date,
        "passed",
        training.validity_months,
    )
    if not expiry_date:
        raise ValueError("Certificate expiry date could not be computed for the provided record.")

    certificate_text = [
        "IPC Eğitim Sertifikası",
        "",
        f"Adı Soyadı: {user.ad_soyad or f'{user.name} {user.surname}'.strip()}",
        f"Eğitim Adı: {training.title}",
        f"Tarih: {completion_date.strftime('%d.%m.%Y')}",
        f"Geçerlilik Bitiş Tarihi: {expiry_date.strftime('%d.%m.%Y')}",
        "",
        "Bu belge, ilgili eğitimin başarıyla tamamlandığını doğrular.",
        "",
        "Elif Hanım",
        "Yetkili Imza",
    ]

    return _build_pdf_bytes(certificate_text)


def _is_passed_status(status: Optional[str]) -> bool:
    """Normalize supported passed status values."""
    normalized = (status or "").strip().lower()
    return normalized in {"passed", "geçti", "geçti"}


def _build_pdf_bytes(lines: list[str]) -> bytes:
    """Create a very small PDF document with certificate content."""
    escape_map = {
        "\\": "\\\\",
        "(": "\\(",
        ")": "\\)",
    }

    def escape_text(value: str) -> str:
        for source, replacement in escape_map.items():
            value = value.replace(source, replacement)
        return value

    content_lines = [
        "BT",
        "/F1 20 Tf",
        "72 740 Td",
        f"({escape_text(lines[0])}) Tj",
        "0 -30 Td",
    ]

    for line in lines[1:]:
        content_lines.append(f"({escape_text(line)}) Tj")
        content_lines.append("0 -18 Td")

    content_lines.extend(["ET"])
    content_stream = "\n".join(content_lines)

    pdf_objects = [
        "%PDF-1.4\n",
        "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
        "4 0 obj\n<< /Length 0 >>\nstream\n",
        content_stream,
        "\nendstream\nendobj\n",
        "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    ]

    pdf = "".join(pdf_objects)
    length = len(content_stream.encode("latin-1", "replace"))
    pdf = pdf.replace("<< /Length 0 >>", f"<< /Length {length} >>", 1)

    offsets: list[int] = []
    current_offset = 0
    for part in pdf_objects:
        offsets.append(current_offset)
        current_offset += len(part)

    xref_offset = current_offset
    pdf_parts = [pdf]
    pdf_parts.append(f"xref\n0 {len(pdf_objects) + 1}\n")
    pdf_parts.append("0000000000 65535 f \n")
    for offset in offsets:
        pdf_parts.append(f"{offset:010d} 00000 n \n")
    pdf_parts.append(
        f"trailer\n<< /Size {len(pdf_objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_offset}\n%%EOF\n"
    )

    return "".join(pdf_parts).encode("latin-1", "replace")

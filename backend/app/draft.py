import os
from datetime import datetime
from docxtpl import DocxTemplate

from .models import AnswerDraftRequest


TEMPLATES_DIR = os.path.join(os.path.dirname(__file__), "templates")


def _ensure_signature_date(date_str: str | None) -> str:
    """
    If the user doesn't provide a signature date, default to today.
    Otherwise just pass through the string.
    """
    if not date_str:
        return datetime.today().strftime("%B %d, %Y")  # e.g. "January 15, 2025"
    return date_str


def generate_answer_docx(payload: AnswerDraftRequest) -> tuple[bytes, str]:
    """
    Renders the 'Answer to Complaint' DOCX using docxtpl and returns (file_bytes, filename).
    """
    template_path = os.path.join(TEMPLATES_DIR, "answer_complaint_template.docx")
    if not os.path.exists(template_path):
        raise FileNotFoundError(f"Template not found at {template_path}")

    tpl = DocxTemplate(template_path)

    context = {
        "court_name": payload.court_name,
        "case_number": payload.case_number,
        "plaintiff_name": payload.plaintiff_name,
        "defendant_name": payload.defendant_name,
        "defendant_address": payload.defendant_address or "",
        "county": payload.county or "",
        "allegations": [
            {
                "number": a.number,
                "response": a.response,
                "explanation": a.explanation or "",
            }
            for a in payload.allegations
        ],
        "affirmative_defenses": payload.affirmative_defenses or "",
        "additional_relief": payload.additional_relief or "",
        "signer_name": payload.signer_name,
        "signer_phone": payload.signer_phone or "",
        "signer_email": payload.signer_email or "",
        "signer_address": payload.signer_address or "",
        "signature_date": _ensure_signature_date(payload.signature_date),
    }

    tpl.render(context)

    # Save to bytes in memory
    from io import BytesIO

    buf = BytesIO()
    tpl.save(buf)
    buf.seek(0)

    filename = f"Answer_to_Complaint_{payload.case_number or 'draft'}.docx"
    return buf.read(), filename

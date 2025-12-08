from __future__ import annotations

from datetime import datetime
from pathlib import Path
from typing import List

import re
from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response, FileResponse

from docxtpl import DocxTemplate

from .models import (
    ExtractedText,
    ErrorResponse,
    AnalysisRequest,
    AnalysisResult,
    Task,
    AnswerDraftRequest,
    CaseSummary, 
)
from .ocr import extract_text
from .llm import analyze_document


# ---------- Helpers for calendar (.ics) ----------


def _parse_date_for_ics(date_str: str | None) -> str | None:
    """
    Try to turn a human date like '01/15/2025' or 'January 15, 2025'
    into YYYYMMDD for all-day events in ICS.
    Returns None if it can't parse.
    """
    if not date_str:
        return None

    text = date_str.strip()

    # Try common numeric formats
    for fmt in ("%m/%d/%Y", "%m/%d/%y", "%Y-%m-%d"):
        try:
            dt = datetime.strptime(text, fmt)
            return dt.strftime("%Y%m%d")
        except ValueError:
            continue

    # Try Month Day, Year (e.g. January 15, 2025)
    month_pattern = (
        r"^(January|February|March|April|May|June|July|August|September|October|November|December)"
        r"\s+\d{1,2},\s+\d{4}$"
    )
    if re.match(month_pattern, text):
        try:
            dt = datetime.strptime(text, "%B %d, %Y")
            return dt.strftime("%Y%m%d")
        except ValueError:
            pass

    return None


# ---------- FastAPI app setup ----------

app = FastAPI(
    title="Court Companion API",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------- Basic health check ----------


@app.get("/health")
def health_check():
    return {"status": "ok"}


# ---------- Upload + OCR ----------


@app.post(
    "/upload",
    response_model=ExtractedText,
    responses={400: {"model": ErrorResponse}},
)
async def upload_document(file: UploadFile = File(...)):
    if not file:
        raise HTTPException(status_code=400, detail="No file uploaded")

    try:
        text, page_count, used_ocr = extract_text(file)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to process file: {e}")

    if not text.strip():
        raise HTTPException(
            status_code=400,
            detail="No text could be extracted from the document",
        )

    max_chars = 20000
    content = text[:max_chars]

    return ExtractedText(
        filename=file.filename,
        content=content,
        page_count=page_count,
        has_ocr=used_ocr,
    )


# ---------- Analyze: classification + summary + dates/tasks ----------


@app.post(
    "/analyze",
    response_model=AnalysisResult,
    responses={400: {"model": ErrorResponse}},
)
async def analyze_document_endpoint(payload: AnalysisRequest):
    """
    Classify a filing and generate a plain-English summary + key dates + tasks.
    """
    text = (payload.text or "").strip()
    if not text:
        raise HTTPException(status_code=400, detail="No text provided for analysis")

    try:
        result = analyze_document(payload)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Analysis failed: {e}")

    return result


# ---------- Calendar (.ics) generator ----------


@app.post("/calendar")
async def generate_calendar(tasks: List[Task]):
    """
    Accepts a list of tasks and returns an .ics calendar file.
    Only tasks with a parsable due_date will become events.
    """
    events: List[str] = []
    dtstamp = datetime.utcnow().strftime("%Y%m%dT%H%M%SZ")

    for idx, task in enumerate(tasks):
        ics_date = _parse_date_for_ics(task.due_date)
        if not ics_date:
            # Skip tasks without a good date
            continue

        summary = task.description.replace("\n", " ")
        description_parts: List[str] = []

        if task.notes:
            description_parts.append(task.notes)
        if task.source_date and task.source_date != task.due_date:
            description_parts.append(f"Source date in document: {task.source_date}")

        description = "\\n".join(description_parts) if description_parts else ""

        uid = f"task-{idx}-{ics_date}@civic-copilot"

        event_lines = [
            "BEGIN:VEVENT",
            f"UID:{uid}",
            f"DTSTAMP:{dtstamp}",
            f"SUMMARY:{summary}",
            f"DTSTART;VALUE=DATE:{ics_date}",
        ]
        if description:
            event_lines.append(f"DESCRIPTION:{description}")
        event_lines.append("END:VEVENT")

        events.append("\n".join(event_lines))

    if not events:
        raise HTTPException(
            status_code=400,
            detail="No tasks with usable due_date values were provided.",
        )

    ics_content = "BEGIN:VCALENDAR\n"
    ics_content += "VERSION:2.0\n"
    ics_content += "PRODID:-//Court Companion//Checklist Calendar//EN\n"
    ics_content += "\n".join(events) + "\n"
    ics_content += "END:VCALENDAR\n"

    return Response(
        content=ics_content,
        media_type="text/calendar",
        headers={
            "Content-Disposition": 'attachment; filename="civic_copilot_tasks.ics"'
        },
    )


# ---------- Draft: Answer to Complaint (DOCX) ----------


def _build_answer_context(payload: AnswerDraftRequest) -> dict:
    """
    Convert AnswerDraftRequest into a context dict for the docx template.
    This assumes your template uses Jinja-style variables like
    {{ plaintiff_name }}, {{ case_number }}, {{ paragraph1_response }}, etc.
    """
    ctx: dict = {
        "court_name": payload.court_name,
        "case_number": payload.case_number,
        "plaintiff_name": payload.plaintiff_name,
        "defendant_name": payload.defendant_name,
        "defendant_address": payload.defendant_address or "",
        "county": payload.county or "",
        "defendant_signature": payload.signer_name,
        "defendant_phone": payload.signer_phone or "",
        "defendant_email": payload.signer_email or "",
        "defendant_full_address": payload.signer_address or "",
        "signature_date": payload.signature_date or "",
    }

    # Map allegations to paragraph responses like {{ paragraph1_response }}
    for allegation in payload.allegations:
        key = f"paragraph{allegation.number}_response"

        if allegation.explanation:
            text = allegation.explanation
        else:
            # Fallback based on admit/deny/lack_knowledge
            if allegation.response == "admit":
                text = f"Defendant admits the allegations in Paragraph {allegation.number}."
            elif allegation.response == "deny":
                text = f"Defendant denies the allegations in Paragraph {allegation.number}."
            elif allegation.response == "lack_knowledge":
                text = (
                    "Defendant lacks knowledge or information sufficient to form a belief "
                    f"as to the truth of the allegations in Paragraph {allegation.number}, "
                    "and therefore denies them."
                )
            else:
                text = f"Defendant responds to Paragraph {allegation.number} as appropriate."

        ctx[key] = text

    # Affirmative defenses + additional relief
    ctx["affirmative_defenses"] = payload.affirmative_defenses or ""
    ctx["additional_relief"] = payload.additional_relief or ""

    return ctx


@app.post("/draft/answer")
async def draft_answer(payload: AnswerDraftRequest):
    """
    Generate an 'Answer to Complaint' DOCX using a docxtpl template.
    Returns the file as a download.
    """
    if payload.template_type != "answer_complaint":
        raise HTTPException(
            status_code=400,
            detail="Unsupported template_type for this endpoint.",
        )

    # Locate the template file: backend/app/templates/answer_complaint_template.docx
    base_dir = Path(__file__).resolve().parent
    template_path = base_dir / "templates" / "answer_complaint_template.docx"

    if not template_path.exists():
        raise HTTPException(
            status_code=500,
            detail=f"Template not found at {template_path}",
        )

    context = _build_answer_context(payload)

    try:
        doc = DocxTemplate(str(template_path))
        doc.render(context)

        # Save to a temporary file
        output_path = base_dir / "answer_draft_output.docx"
        doc.save(str(output_path))
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to generate document: {e}",
        )

    return FileResponse(
        path=str(output_path),
        media_type=(
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        ),
        filename="answer_to_complaint_draft.docx",
    )

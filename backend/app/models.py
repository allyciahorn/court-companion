from typing import List, Optional
from pydantic import BaseModel, Field

class ExtractedText(BaseModel):
    filename: str
    content: str
    page_count: int
    has_ocr: bool


class ErrorResponse(BaseModel):
    detail: str


class KeyDate(BaseModel):
    label: str
    date_text: str
    source_excerpt: str


class Task(BaseModel):
    description: str
    due_date: Optional[str] = None
    source_date: Optional[str] = None
    notes: Optional[str] = None


class AnalysisRequest(BaseModel):
    text: str


class AnalysisResult(BaseModel):
    filing_type: str
    confidence: float
    summary: str
    key_dates: List[KeyDate] = Field(default_factory=list)
    tasks: List[Task] = Field(default_factory=list)
    notes: str


class AllegationResponse(BaseModel):
    number: int
    response: str  # "admit", "deny", or "lack_knowledge"
    explanation: Optional[str] = None


class AnswerDraftRequest(BaseModel):
    template_type: str = "answer_complaint"
    court_name: str
    case_number: str
    plaintiff_name: str
    defendant_name: str
    defendant_address: Optional[str] = None
    county: Optional[str] = None

    allegations: List[AllegationResponse] = Field(default_factory=list)

    affirmative_defenses: Optional[str] = None
    additional_relief: Optional[str] = None

    signer_name: str
    signer_phone: Optional[str] = None
    signer_email: Optional[str] = None
    signer_address: Optional[str] = None
    signature_date: Optional[str] = None  # e.g. "01/15/2025"


class AnswerDraftResponse(BaseModel):
    filename: str
    content_type: str = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"

class CaseSummary(BaseModel):
    id: str
    filename: str
    filing_type: str
    summary: str
    last_updated: str  # ISO date string, e.g., "2025-09-26"
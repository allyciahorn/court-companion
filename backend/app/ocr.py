import io
from typing import Tuple

from fastapi import UploadFile
from PyPDF2 import PdfReader
from PIL import Image
import pytesseract


def _extract_text_from_pdf(file_bytes: bytes) -> Tuple[str, int, bool]:
    """
    Extract text from a PDF using PyPDF2.
    For now, we only use PyPDF2 (no per-page OCR yet).
    Returns: (text, page_count, used_ocr_flag)
    """
    reader = PdfReader(io.BytesIO(file_bytes))
    all_text = []

    for page in reader.pages:
        text = page.extract_text() or ""
        all_text.append(text)

    joined = "\n\n".join(all_text)
    used_ocr = False  # we are not actually OCRing pages yet

    return joined, len(reader.pages), used_ocr


def _extract_text_from_image(file_bytes: bytes) -> Tuple[str, int, bool]:
    """
    OCR an image using Tesseract.
    Returns: (text, page_count, used_ocr_flag)
    """
    image = Image.open(io.BytesIO(file_bytes))
    text = pytesseract.image_to_string(image)
    return text, 1, True


def extract_text(file: UploadFile) -> Tuple[str, int, bool]:
    """
    Detects PDF vs image and extracts text.
    Returns (text, page_count, used_ocr)
    """
    file_bytes = file.file.read()
    content_type = file.content_type or ""
    name = (file.filename or "").lower()

    if content_type == "application/pdf" or name.endswith(".pdf"):
        return _extract_text_from_pdf(file_bytes)

    # naive image detection
    if content_type.startswith("image/") or any(
        name.endswith(ext) for ext in [".png", ".jpg", ".jpeg", ".tif", ".tiff"]
    ):
        return _extract_text_from_image(file_bytes)

    # If we don't recognize it, try OCR as image anyway
    return _extract_text_from_image(file_bytes)

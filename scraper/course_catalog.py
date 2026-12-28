"""
DIU Unified Course Catalog (CSE + EEE).
Reads directly from src/data/course-catalog.json so the Python scraper
and TypeScript frontend share one single source of truth.
"""
import json
import re
from pathlib import Path

_CATALOG_PATH = Path(__file__).resolve().parent.parent / "src" / "data" / "course-catalog.json"

try:
    KNOWN_COURSE_TITLES: dict[str, str] = json.loads(_CATALOG_PATH.read_text(encoding="utf-8"))
except Exception:
    KNOWN_COURSE_TITLES = {}


def lookup_course_title(course_code: str) -> str:
    if not course_code:
        return ""
    raw = course_code.strip().upper()
    # Preserve hyphen for numeric BNQF codes like "0713-325"
    if re.match(r"^\d{4}\s*-\s*\d{3,4}$", raw):
        norm = re.sub(r"\s+", "", raw)
        return KNOWN_COURSE_TITLES.get(norm, "")
    # Normalize letter+digit codes like "CSE 316" or "CSE-316" -> "CSE316"
    cleaned = re.sub(r"[\s-]+", "", raw)
    return KNOWN_COURSE_TITLES.get(cleaned, "")

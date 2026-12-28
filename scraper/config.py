from pathlib import Path

# Paths
BASE_DIR = Path(__file__).resolve().parent.parent
SCRAPER_DIR = BASE_DIR / "scraper"
PUBLIC_DATA_DIR = BASE_DIR / "public" / "data"
DEPARTMENTS_DATA_DIR = PUBLIC_DATA_DIR / "departments"
LAST_GOOD_DIR = BASE_DIR / "scraper" / "last_known_good"

# Legacy CSE default URL (preserved for backward compatibility)
NOTICE_URL = "https://webbackend.daffodilvarsity.edu.bd/department/cse/notice"

ALLOWED_DOMAINS = [
    "daffodilvarsity.edu.bd",
    "webbackend.daffodilvarsity.edu.bd",
]

# Semester configuration (can be updated per semester as announced)
SEMESTER_CONFIG = {
    "id": "2026-fall",
    "label": "Fall 2026",
    "start_date": "2026-09-01",
    "end_date": "2026-12-31",
    "timezone": "Asia/Dhaka",
}

# Standard DIU CSE 6 time slots (90-minute periods)
SLOT_MAPPINGS = [
    {"slot_index": 0, "raw": "08:30-10:00", "start": "08:30", "end": "10:00"},
    {"slot_index": 1, "raw": "10:00-11:30", "start": "10:00", "end": "11:30"},
    {"slot_index": 2, "raw": "11:30-01:00", "start": "11:30", "end": "13:00"},
    {"slot_index": 3, "raw": "01:00-02:30", "start": "13:00", "end": "14:30"},
    {"slot_index": 4, "raw": "02:30-04:00", "start": "14:30", "end": "16:00"},
    {"slot_index": 5, "raw": "04:00-05:30", "start": "16:00", "end": "17:30"},
]

# Standard DIU EEE 1-hour time slots (with 12:30-13:00 break)
EEE_SLOT_MAPPINGS = [
    {"slot_index": 0, "raw": "08:30-09:30", "start": "08:30", "end": "09:30"},
    {"slot_index": 1, "raw": "09:30-10:30", "start": "09:30", "end": "10:30"},
    {"slot_index": 2, "raw": "10:30-11:30", "start": "10:30", "end": "11:30"},
    {"slot_index": 3, "raw": "11:30-12:30", "start": "11:30", "end": "12:30"},
    {"slot_index": 4, "raw": "01:00-02:00", "start": "13:00", "end": "14:00"},
    {"slot_index": 5, "raw": "02:00-03:00", "start": "14:00", "end": "15:00"},
    {"slot_index": 6, "raw": "03:00-04:00", "start": "15:00", "end": "16:00"},
    {"slot_index": 7, "raw": "04:00-05:00", "start": "16:00", "end": "17:00"},
    {"slot_index": 8, "raw": "05:00-06:00", "start": "17:00", "end": "18:00"},
]

DAYS_MAP = {
    "SATURDAY": "Saturday",
    "SUNDAY": "Sunday",
    "MONDAY": "Monday",
    "TUESDAY": "Tuesday",
    "WEDNESDAY": "Wednesday",
    "THURSDAY": "Thursday",
    "FRIDAY": "Friday",
}

DEPARTMENTS = {
    "cse": {
        "id": "cse",
        "code": "CSE",
        "name": "Computer Science & Engineering",
        "short_name": "Computer Science",
        "cohort_label": "Batch",
        "notice_url": "https://webbackend.daffodilvarsity.edu.bd/department/cse/notice",
        "required_days": ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"],
        "min_classes": 400,
        "slots": SLOT_MAPPINGS,
        "legacy_root_publish": True,
    },
    "eee": {
        "id": "eee",
        "code": "EEE",
        "name": "Electrical & Electronic Engineering",
        "short_name": "Electrical & Electronic",
        "cohort_label": "Level-Term",
        "notice_url": "https://webbackend.daffodilvarsity.edu.bd/department/eee/notice",
        "required_days": ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday"],
        "min_classes": 200,
        "slots": EEE_SLOT_MAPPINGS,
        "legacy_root_publish": False,
        "file_ext": ".pdf",
    },
    "swe": {
        "id": "swe",
        "code": "SWE",
        "name": "Software Engineering",
        "short_name": "Software Engineering",
        "cohort_label": "Batch",
        "notice_url": "https://webbackend.daffodilvarsity.edu.bd/department/swe/notice",
        "required_days": ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"],
        "min_classes": 300,
        "slots": SLOT_MAPPINGS,
        "legacy_root_publish": False,
        "file_ext": ".xlsx",
    },
}


def get_department_config(dept_id: str) -> dict:
    key = (dept_id or "cse").strip().lower()
    if key not in DEPARTMENTS:
        raise ValueError(f"Unsupported department '{dept_id}'. Supported: {list(DEPARTMENTS.keys())}")
    return DEPARTMENTS[key]

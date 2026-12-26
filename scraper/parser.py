import re
import hashlib
from pathlib import Path
from typing import List, Dict, Any, Optional, Tuple

from scraper.config import SLOT_MAPPINGS, DAYS_MAP
from scraper.course_catalog import lookup_course_title

KNOWN_HEADER_CELLS = {
    "room",
    "course",
    "teacher",
    "routine",
    "effective from",
    "slot",
    "time",
    "day",
    "sl",
    "no",
    "-",
}


def clean_text(val: Any) -> str:
    if val is None:
        return ""
    text = str(val).replace("\r", " ").replace("\n", " ")
    return re.sub(r"\s+", " ", text).strip()


def _to_24h(hour_str: str, min_str: str) -> str:
    """Converts DIU daytime slot hours (08:30..07:00) into 24-hour HH:MM."""
    h = int(hour_str)
    m = int(min_str)
    # DIU classes run between 07:00 and 21:00; hours 01..06 are always PM (13..18)
    if 1 <= h <= 6:
        h += 12
    return f"{h:02d}:{m:02d}"


def extract_slot_mappings_from_row(row: List[Any]) -> Optional[List[Dict[str, Any]]]:
    """
    Detects a PDF time-slot header row (e.g. '08:30-10:00', '10:00-11:30', ...)
    and dynamically builds SLOT_MAPPINGS so Ramadan or revised slot timings are
    parsed accurately instead of silently using stale hardcoded times.
    """
    if not row:
        return None

    time_range_re = re.compile(r"(\d{1,2})\s*:\s*(\d{2})\s*[-–—]\s*(\d{1,2})\s*:\s*(\d{2})")
    found_slots: List[Dict[str, Any]] = []
    seen_ranges = set()

    for idx, cell in enumerate(row):
        text = clean_text(cell)
        if not text:
            continue
        m = time_range_re.search(text)
        if not m:
            continue
        sh, sm, eh, em = m.group(1), m.group(2), m.group(3), m.group(4)
        start_24 = _to_24h(sh, sm)
        end_24 = _to_24h(eh, em)
        if start_24 >= end_24:
            continue
        slot_index = idx // 3
        range_key = (slot_index, start_24, end_24)
        if range_key in seen_ranges:
            continue
        seen_ranges.add(range_key)
        found_slots.append({
            "slot_index": slot_index,
            "raw": f"{int(sh):02d}:{int(sm):02d}-{int(eh):02d}:{int(em):02d}",
            "start": start_24,
            "end": end_24,
        })

    # Require at least 4 distinct time slots to treat the row as a valid slot header
    if len(found_slots) >= 4:
        found_slots.sort(key=lambda s: s["slot_index"])
        return found_slots
    return None


def parse_course_cell(cell_text: str) -> Tuple[Optional[str], Optional[str]]:
    """
    Parses cell text like:
      'CSE311(64_D)'
      'CSE 311(64_D1)'
      'CSE223(RE_A(3C))'
      'CSE416(RE_A(2C'   (unclosed trailing parenthesis from PDF margin clip)
    Returns (course_code, raw_section).
    """
    cleaned = clean_text(cell_text)
    if not cleaned:
        return None, None

    # Allow optional closing parenthesis at the end in case the PDF clipped the final ')'
    match = re.match(r"^([A-Z]{2,6}\s*\d{3,4})\s*\((.+?)\)?$", cleaned, re.IGNORECASE)
    if not match:
        return None, None

    raw_code = match.group(1).strip()
    code_match = re.match(r"^([A-Z]+)\s*(\d+)$", raw_code, re.IGNORECASE)
    if code_match:
        norm_code = f"{code_match.group(1).upper()} {code_match.group(2)}"
    else:
        norm_code = raw_code.upper()

    raw_section = match.group(2).strip()
    # Balance any unclosed credit parenthesis inside raw_section, e.g. 'RE_A(2C' -> 'RE_A(2C)'
    if raw_section.count("(") > raw_section.count(")"):
        raw_section += ")" * (raw_section.count("(") - raw_section.count(")"))

    return norm_code, raw_section


def parse_section_info(raw_section: str) -> Dict[str, str]:
    """
    Extracts batch, main section, and subsection cleanly without leaking retake labs
    into 'General'.
    Examples:
      '64_D'         -> batch: '64', section: 'D', subsection: ''
      '64_D1'        -> batch: '64', section: 'D', subsection: 'D1'
      '67_F2'        -> batch: '67', section: 'F', subsection: 'F2'
      'RE_A(3C)'     -> batch: 'RE', section: 'A', subsection: '3C'
      'RE_A1(1.5C)'  -> batch: 'RE', section: 'A1(1.5C)', subsection: '1.5C'
      'RE_A(2C'      -> batch: 'RE', section: 'A(2C)', subsection: '2C'
      '63_RE_A'      -> batch: 'RE', section: '63_A', subsection: ''
      'RE_B'         -> batch: 'RE', section: 'B', subsection: ''
    """
    cleaned = clean_text(raw_section).replace(" ", "")
    # Repair any unclosed parenthesis like 'RE_A(2C' or 'RE_A1(1.5C'
    if cleaned.count("(") > cleaned.count(")"):
        cleaned += ")" * (cleaned.count("(") - cleaned.count(")"))

    # 1. Batch-prefixed retake: e.g. '63_RE_A' or '63_RE_A1(1.5C)'
    m_batch_re = re.match(r"^(\d+)_RE_([A-Z]\d*)(?:\((.*?)\))?$", cleaned, re.IGNORECASE)
    if m_batch_re:
        orig_batch = m_batch_re.group(1)
        sec_part = m_batch_re.group(2).upper()
        credit_sub = (m_batch_re.group(3) or "").upper()
        section_val = f"{orig_batch}_{sec_part}({credit_sub})" if credit_sub else f"{orig_batch}_{sec_part}"
        return {
            "batch": "RE",
            "section": section_val,
            "subsection": credit_sub,
            "full_section": f"RE_{section_val}",
        }

    # 2. Normal numeric cohort pattern: '64_D' or '64_D1' or '64_D2'
    m1 = re.match(r"^(\d+)_([A-Z])([A-Z]?\d*)$", cleaned, re.IGNORECASE)
    if m1:
        batch = m1.group(1)
        sec_letter = m1.group(2).upper()
        suffix = m1.group(3)
        subsection = f"{sec_letter}{suffix}" if suffix and not suffix.startswith(sec_letter) else suffix
        return {
            "batch": batch,
            "section": sec_letter,
            "subsection": subsection if subsection else "",
            "full_section": f"{batch}_{sec_letter}",
        }

    # 3. Retake / Special pattern with optional subsection digit & credit/track tag:
    #    'RE_A', 'RE_A(3C)', 'RE_A1(1.5C)', 'RE_A1(1C)', 'RE_A(3C)(IC)'
    m2 = re.match(r"^([A-Z0-9]+)_([A-Z])(\d*)(?:\((.*)\))?$", cleaned, re.IGNORECASE)
    if m2:
        batch = m2.group(1).upper()
        sec_letter = m2.group(2).upper()
        sec_digit = m2.group(3) or ""
        credit_raw = (m2.group(4) or "").strip()

        # Preserve subsection digit + credit tag in section when digit or non-3C lab credit exists
        # so distinct tracks like RE_A1(1.5C) and RE_A1(1C) never collide in SetupModal or schedule derivation.
        if sec_digit:
            sec_name = f"{sec_letter}{sec_digit}({credit_raw})" if credit_raw else f"{sec_letter}{sec_digit}"
        elif credit_raw and credit_raw.upper() not in {"3C"}:
            sec_name = f"{sec_letter}({credit_raw})"
        else:
            sec_name = sec_letter

        return {
            "batch": batch,
            "section": sec_name,
            "subsection": credit_raw,
            "full_section": f"{batch}_{sec_name}",
        }

    # Fallback for truly arbitrary section strings
    return {
        "batch": "General",
        "section": cleaned,
        "subsection": "",
        "full_section": cleaned,
    }


def clean_room(room_str: str) -> str:
    cleaned = clean_text(room_str)
    # Remove nested parenthetical lab notes from room ID, e.g. 'KT-501(A) (COM LAB)' -> 'KT-501(A)'
    cleaned = re.sub(r"\s*\([^)]*LAB[^)]*\)", "", cleaned, flags=re.I)
    return clean_text(cleaned)


def is_lab_cell(room_str: str, course_code: str) -> bool:
    room_upper = (room_str or "").upper()
    if "LAB" in room_upper:
        return True
    title = lookup_course_title(course_code).upper()
    if "LAB" in title:
        return True
    return False


def detect_day_from_page(text: str) -> Optional[str]:
    if not text:
        return None
    upper = text.upper()
    for key, day_name in DAYS_MAP.items():
        if re.search(r"\b" + key + r"\b", upper):
            return day_name
    return None


def detect_day_from_row(row: List[Any]) -> Optional[str]:
    """Checks if a table row represents a day divider (e.g. ['SATURDAY'] or ['SUNDAY'])."""
    if not row:
        return None
    row_text = " ".join([clean_text(c) for c in row if c]).strip().upper()
    for key, val in DAYS_MAP.items():
        if re.match(r"^" + key + r"$", row_text):
            return val
        for cell in row:
            if clean_text(cell).strip().upper() == key:
                return val
    return None


def generate_class_id(
    batch: str,
    section: str,
    subsection: str,
    course_code: str,
    day: str,
    start_time: str,
    room: str,
) -> str:
    key = f"{batch}_{section}_{subsection}_{course_code}_{day}_{start_time}_{room}".lower()
    return hashlib.md5(key.encode("utf-8")).hexdigest()[:12]


def extract_raw_classes(
    pdf_path: Path,
    diagnostics: Optional[Dict[str, Any]] = None,
) -> List[Dict[str, Any]]:
    classes: List[Dict[str, Any]] = []
    unparsed_cells: List[Dict[str, Any]] = []
    current_day: Optional[str] = None
    active_slots: List[Dict[str, Any]] = list(SLOT_MAPPINGS)
    detected_slot_headers = 0

    import pdfplumber

    print(f"Parsing PDF tables from: {pdf_path}")
    with pdfplumber.open(pdf_path) as pdf:
        for page_idx, page in enumerate(pdf.pages, start=1):
            tables = page.extract_tables()
            if not tables:
                continue

            for table in tables:
                for row in table:
                    if not row or len(row) < 1:
                        continue

                    day_in_row = detect_day_from_row(row)
                    if day_in_row:
                        current_day = day_in_row
                        continue

                    # Dynamically verify / adopt time slot headers from PDF
                    row_slots = extract_slot_mappings_from_row(row)
                    if row_slots:
                        active_slots = row_slots
                        detected_slot_headers += 1
                        continue

                    if not current_day:
                        day_on_page = detect_day_from_page(page.extract_text() or "")
                        if day_on_page:
                            current_day = day_on_page

                    if not current_day:
                        continue

                    if len(row) < 3:
                        continue

                    max_cols = max((s["slot_index"] + 1) * 3 for s in active_slots)
                    row_cleaned = [clean_text(cell) for cell in row]
                    if len(row_cleaned) < max_cols:
                        row_cleaned += [""] * (max_cols - len(row_cleaned))

                    for slot_info in active_slots:
                        slot_idx = slot_info["slot_index"]
                        base_idx = slot_idx * 3

                        room_cell = row_cleaned[base_idx]
                        course_cell = row_cleaned[base_idx + 1]
                        teacher_cell = row_cleaned[base_idx + 2]

                        if not course_cell:
                            continue

                        if course_cell.lower() in KNOWN_HEADER_CELLS:
                            continue

                        course_code, raw_sec = parse_course_cell(course_cell)
                        if not course_code or not raw_sec:
                            # Record dropped non-empty course-like cells for validator visibility
                            if re.search(r"[A-Z]{2,5}\s*\d{3}", course_cell, re.I):
                                unparsed_cells.append({
                                    "page": page_idx,
                                    "day": current_day,
                                    "slot": slot_info["raw"],
                                    "raw": course_cell,
                                    "room": room_cell,
                                })
                            continue

                        sec_info = parse_section_info(raw_sec)
                        room = clean_room(room_cell)
                        teacher = clean_text(teacher_cell)
                        if teacher == "-":
                            teacher = ""

                        class_type = "lab" if is_lab_cell(room_cell, course_code) else "theory"
                        course_title = lookup_course_title(course_code)

                        cls_id = generate_class_id(
                            sec_info["batch"],
                            sec_info["section"],
                            sec_info["subsection"],
                            course_code,
                            current_day,
                            slot_info["start"],
                            room,
                        )

                        item = {
                            "id": cls_id,
                            "courseCode": course_code,
                            "courseTitle": course_title,
                            "batch": sec_info["batch"],
                            "section": sec_info["section"],
                            "subsection": sec_info["subsection"],
                            "day": current_day,
                            "startTime": slot_info["start"],
                            "endTime": slot_info["end"],
                            "room": room,
                            "instructor": teacher,
                            "classType": class_type,
                            "rawSlot": slot_info["raw"],
                            "slotIndex": slot_idx,
                            "_page": page_idx,
                        }
                        classes.append(item)

    if diagnostics is not None:
        diagnostics["unparsed_cells"] = unparsed_cells
        diagnostics["detected_slot_headers"] = detected_slot_headers

    if unparsed_cells:
        print(f"WARNING: {len(unparsed_cells)} course-like cells could not be parsed.")
    print(f"Extracted {len(classes)} raw class instances from PDF (slot headers verified: {detected_slot_headers}).")
    return classes


def merge_consecutive_lab_slots(raw_classes: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """
    Merges adjacent lab slots into a single class block (e.g. 10:00-11:30 + 11:30-13:00 -> 10:00-13:00)
    ONLY when course, day, room, teacher, batch, section, and subsection match.
    """
    if not raw_classes:
        return []

    sorted_classes = sorted(
        raw_classes,
        key=lambda x: (
            x["day"],
            x["batch"],
            x["section"],
            x["subsection"],
            x["courseCode"],
            x["slotIndex"],
        ),
    )

    merged: List[Dict[str, Any]] = []

    for item in sorted_classes:
        if not merged:
            merged.append(item.copy())
            continue

        prev = merged[-1]
        is_same_meeting = (
            prev["day"] == item["day"]
            and prev["batch"] == item["batch"]
            and prev["section"] == item["section"]
            and prev["subsection"] == item["subsection"]
            and prev["courseCode"] == item["courseCode"]
            and prev["room"] == item["room"]
            and prev["instructor"] == item["instructor"]
            and prev["classType"] == "lab"
            and item["classType"] == "lab"
            and prev["endTime"] == item["startTime"]
        )

        if is_same_meeting:
            prev["endTime"] = item["endTime"]
            prev["rawSlot"] = f"{prev['startTime']}-{item['endTime']}"
        else:
            merged.append(item.copy())

    print(f"After lab merging: {len(merged)} classes (reduced from {len(raw_classes)})")
    return merged

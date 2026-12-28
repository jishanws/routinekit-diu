import hashlib
import re
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from scraper.config import DAYS_MAP
from scraper.course_catalog import lookup_course_title
from scraper.parser import _to_24h, clean_text


TIME_RANGE_RE = re.compile(r"(\d{1,2})\s*:\s*(\d{2})\s*[-–—]\s*(\d{1,2})\s*:\s*(\d{2})")
LTS_RE = re.compile(r"^(\d+\s*-\s*\d+)\s+([A-Z]\d*|R\d*)$", re.IGNORECASE)
EEE_COURSE_RE = re.compile(
    r"^(\d{4}\s*-\s*\d{3,4}|[A-Z]{2,5}\s*-?\s*\d{3,4})(?:\s+([A-Z]\d*|R\d*))?$",
    re.IGNORECASE,
)


def normalize_eee_room(raw_room: str) -> str:
    room = clean_text(raw_room)
    if not room:
        return ""
    if re.match(r"^\d{2,4}[A-Z]?$", room, re.IGNORECASE):
        return f"EEE-{room.upper()}"
    return room.upper()


def parse_eee_lts(raw_lts: str) -> Optional[Tuple[str, str, str]]:
    """
    Parses EEE Level-Term-Section string like:
      '1-1 A' -> ('1-1', 'A', '')
      '1-2 E1' -> ('1-2', 'E', 'E1')
      '3-2 R' -> ('3-2', 'RE', '')
    Returns (batch/level_term, section, subsection).
    """
    text = clean_text(raw_lts)
    if not text:
        return None

    m = LTS_RE.match(text)
    if not m:
        return None

    level_term = re.sub(r"\s+", "", m.group(1))
    sec_raw = m.group(2).upper()

    if sec_raw == "R" or sec_raw.startswith("R"):
        # Retake cohort in EEE is marked with section 'R' (e.g. '1-1 R', '3-2 R')
        return level_term, "RE", ""

    sub_match = re.match(r"^([A-Z])(\d+)$", sec_raw)
    if sub_match:
        return level_term, sub_match.group(1), sec_raw

    return level_term, sec_raw, ""


def parse_eee_course_cell(raw_course: str) -> Optional[Tuple[str, str]]:
    """
    Parses EEE course cell like:
      '0713-325 D' -> ('0713-325', 'D')
      '0713-224 B1' -> ('0713-224', 'B1')
      '0541-113 R' -> ('0541-113', 'R')
    Returns (course_code, section_token).
    """
    text = clean_text(raw_course)
    if not text:
        return None

    m = EEE_COURSE_RE.match(text)
    if not m:
        return None

    code = re.sub(r"\s+", "", m.group(1)).upper()
    sec_tok = (m.group(2) or "").upper()
    return code, sec_tok


def _build_eee_slot_columns(
    time_row: List[Any], sub_header_row: List[Any]
) -> List[Dict[str, Any]]:
    """
    Dynamically maps each (L-T-S, Course, TI) column triplet to the time-slot header
    directly above it. Handles variable column widths (e.g. Sunday's 2-column
    Departmental Meeting & OBE Session) and header typos like 'MSA' in the 5:00-6:00 col.
    """
    slots: List[Dict[str, Any]] = []
    num_cols = max(len(time_row), len(sub_header_row))

    # Collect parsed time headers keyed by column index
    time_headers: Dict[int, Tuple[str, str, str]] = {}
    for col_idx in range(num_cols):
        cell = clean_text(time_row[col_idx]) if col_idx < len(time_row) else ""
        m = TIME_RANGE_RE.search(cell)
        if m:
            sh, sm, eh, em = m.group(1), m.group(2), m.group(3), m.group(4)
            start_24 = _to_24h(sh, sm)
            end_24 = _to_24h(eh, em)
            if start_24 < end_24:
                raw = f"{int(sh):02d}:{int(sm):02d}-{int(eh):02d}:{int(em):02d}"
                time_headers[col_idx] = (start_24, end_24, raw)

    col_idx = 1
    while col_idx + 2 < num_cols:
        c0 = clean_text(sub_header_row[col_idx]).upper() if col_idx < len(sub_header_row) else ""
        c1 = clean_text(sub_header_row[col_idx + 1]).upper() if col_idx + 1 < len(sub_header_row) else ""
        c2 = clean_text(sub_header_row[col_idx + 2]).upper() if col_idx + 2 < len(sub_header_row) else ""

        if "L-T-S" in c0 and "COURSE" in c1 and ("TI" in c2 or c2 == ""):
            header = time_headers.get(col_idx)
            if not header and slots:
                # Fallback if header cell has a typo (e.g. 'MSA' in Saturday 5:00-6:00)
                prev_end = slots[-1]["end"]
                h, m = map(int, prev_end.split(":"))
                next_end = f"{h + 1:02d}:{m:02d}"
                header = (prev_end, next_end, f"{prev_end}-{next_end}")

            if header:
                start_24, end_24, raw = header
                slots.append({
                    "col_lts": col_idx,
                    "col_course": col_idx + 1,
                    "col_ti": col_idx + 2,
                    "start": start_24,
                    "end": end_24,
                    "raw": raw,
                    "slot_index": len(slots),
                })
            col_idx += 3
        else:
            col_idx += 1

    return slots


def _split_lines(cell: Any) -> List[str]:
    if cell is None:
        return []
    return [clean_text(line) for line in str(cell).splitlines() if clean_text(line)]


def _generate_eee_class_id(
    day: str,
    start: str,
    room: str,
    course: str,
    batch: str,
    section: str,
    subsection: str,
) -> str:
    seed = f"EEE|{day}|{start}|{room}|{course}|{batch}|{section}|{subsection}"
    return "eee_" + hashlib.sha1(seed.encode("utf-8")).hexdigest()[:12]


def extract_eee_teachers(pdf_path: Path) -> Dict[str, Dict[str, str]]:
    """
    Extracts the privacy-clean EEE faculty directory (Initial -> Name + Email,
    explicitly omitting personal phone numbers) from the PDF's teacher pages.
    """
    import pdfplumber

    teachers: Dict[str, Dict[str, str]] = {}

    with pdfplumber.open(pdf_path) as pdf:
        for page in pdf.pages:
            tables = page.extract_tables() or []
            for table in tables:
                if not table or len(table[0]) != 4:
                    continue
                first_cell = clean_text(table[0][0]).lower()
                if "teacher" not in first_cell and clean_text(table[0][0]).lower() != "name":
                    continue

                for row in table:
                    if not row or len(row) < 4:
                        continue
                    name = clean_text(row[0])
                    initial = clean_text(row[1])
                    email = clean_text(row[3])

                    if not name or not initial:
                        continue
                    if name.lower() == "name" or initial.lower() == "initial":
                        continue
                    if "daffodil international university" in name.lower():
                        continue

                    entry: Dict[str, str] = {"name": name}
                    if email and "@" in email:
                        entry["email"] = email
                    teachers[initial.upper()] = entry

    return teachers


def extract_eee_classes(
    pdf_path: Path, diagnostics: Optional[Dict[str, Any]] = None
) -> Tuple[List[Dict[str, Any]], Dict[str, Dict[str, str]]]:
    """
    Extracts all Theory and Lab classes plus the privacy-clean teacher directory
    from a DIU EEE Class Routine PDF.
    """
    import pdfplumber

    teachers = extract_eee_teachers(pdf_path)
    classes: List[Dict[str, Any]] = []
    unparsed_cells: List[Dict[str, Any]] = []

    with pdfplumber.open(pdf_path) as pdf:
        for page_idx, page in enumerate(pdf.pages):
            tables = page.extract_tables() or []
            for table in tables:
                if not table or len(table[0]) < 10:
                    continue

                current_day: Optional[str] = None
                current_type: str = "theory"
                active_slots: List[Dict[str, Any]] = []

                r_idx = 0
                while r_idx < len(table):
                    row = table[r_idx]
                    c0 = clean_text(row[0]) if row else ""
                    c0_upper = c0.upper()

                    # Detect Day banner row (e.g. ['Theory', 'Saturday', ...])
                    row_text_upper = " ".join(clean_text(x).upper() for x in row[:5] if x)
                    for day_key, day_val in DAYS_MAP.items():
                        if re.search(rf"\b{day_key}\b", row_text_upper):
                            current_day = day_val
                            break

                    if c0_upper == "THEORY":
                        current_type = "theory"
                    elif c0_upper == "LAB":
                        current_type = "lab"

                    # Detect time-slot header row paired with the L-T-S / Course / TI sub-header row
                    if r_idx + 1 < len(table):
                        next_row = table[r_idx + 1]
                        next_joined = " ".join(clean_text(x).upper() for x in next_row[:6] if x)
                        if "L-T-S" in next_joined and "COURSE" in next_joined:
                            if c0_upper == "LAB":
                                current_type = "lab"
                            elif c0_upper == "THEORY":
                                current_type = "theory"
                            active_slots = _build_eee_slot_columns(row, next_row)
                            r_idx += 2
                            continue

                    # Skip non-room rows (empty, title, headers)
                    if not current_day or not active_slots:
                        r_idx += 1
                        continue
                    if not c0 or c0_upper in {"ROOM", "THEORY", "LAB"}:
                        r_idx += 1
                        continue
                    if "DAFFODIL" in c0_upper or "DEPARTMENT" in c0_upper:
                        r_idx += 1
                        continue

                    room_norm = normalize_eee_room(c0)

                    for slot in active_slots:
                        lts_raw = row[slot["col_lts"]] if slot["col_lts"] < len(row) else ""
                        course_raw = row[slot["col_course"]] if slot["col_course"] < len(row) else ""
                        ti_raw = row[slot["col_ti"]] if slot["col_ti"] < len(row) else ""

                        lts_lines = _split_lines(lts_raw)
                        course_lines = _split_lines(course_raw)
                        ti_lines = _split_lines(ti_raw)

                        if not course_lines and not lts_lines:
                            continue

                        # Handle line-wrapped single course cells (e.g. "0531-122\nD1" with single L-T-S "1-2 D")
                        if (
                            len(lts_lines) == 1
                            and len(course_lines) > 1
                            and not EEE_COURSE_RE.match(course_lines[1])
                        ):
                            course_lines = [" ".join(course_lines)]

                        line_count = max(len(course_lines), len(lts_lines))
                        for li in range(line_count):
                            lts_str = lts_lines[li] if li < len(lts_lines) else (lts_lines[0] if lts_lines else "")
                            course_str = course_lines[li] if li < len(course_lines) else (course_lines[0] if course_lines else "")
                            ti_str = ti_lines[li] if li < len(ti_lines) else (ti_lines[0] if ti_lines else "")

                            parsed_course = parse_eee_course_cell(course_str)
                            parsed_lts = parse_eee_lts(lts_str)

                            if not parsed_course or not parsed_lts:
                                if course_str and not any(
                                    skip in course_str.lower()
                                    for skip in ["break", "meeting", "obe", "session"]
                                ):
                                    unparsed_cells.append({
                                        "page": page_idx + 1,
                                        "day": current_day,
                                        "room": room_norm,
                                        "lts": lts_str,
                                        "course": course_str,
                                        "ti": ti_str,
                                    })
                                continue

                            course_code, course_sec = parsed_course
                            batch, section, subsection = parsed_lts

                            # Refine lab subsection from course cell (e.g. '0713-224 B1' when L-T-S is '2-2 B')
                            if not subsection and course_sec and re.match(r"^[A-Z]\d+$", course_sec):
                                subsection = course_sec

                            instructor = ti_str.strip() or "-"
                            teacher_info = teachers.get(instructor.upper())

                            cls_obj: Dict[str, Any] = {
                                "id": _generate_eee_class_id(
                                    current_day,
                                    slot["start"],
                                    room_norm,
                                    course_code,
                                    batch,
                                    section,
                                    subsection,
                                ),
                                "courseCode": course_code,
                                "courseTitle": lookup_course_title(course_code),
                                "batch": batch,
                                "section": section,
                                "day": current_day,
                                "startTime": slot["start"],
                                "endTime": slot["end"],
                                "room": room_norm,
                                "instructor": instructor,
                                "classType": current_type,
                                "rawSlot": slot["raw"],
                                "slotIndex": slot["slot_index"],
                            }
                            if subsection:
                                cls_obj["subsection"] = subsection
                            if teacher_info:
                                cls_obj["instructorName"] = teacher_info["name"]
                                if teacher_info.get("email"):
                                    cls_obj["instructorEmail"] = teacher_info["email"]

                            classes.append(cls_obj)

                    r_idx += 1

    if diagnostics is not None:
        diagnostics["unparsed_cells"] = unparsed_cells
        diagnostics["teachers_extracted"] = len(teachers)

    return classes, teachers


def merge_consecutive_eee_slots(classes: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """
    Merges consecutive 1-hour slots for the exact same class meeting
    (common for 2-hour EEE labs and 2-hour combined theory sessions).
    """
    if not classes:
        return []

    sorted_cls = sorted(
        classes,
        key=lambda c: (
            c["day"],
            c["room"],
            c["courseCode"],
            c["batch"],
            c["section"],
            c.get("subsection", ""),
            c["instructor"],
            c["startTime"],
        ),
    )

    merged: List[Dict[str, Any]] = []
    for cls in sorted_cls:
        if merged:
            prev = merged[-1]
            is_same_meeting = (
                prev["day"] == cls["day"]
                and prev["room"] == cls["room"]
                and prev["courseCode"] == cls["courseCode"]
                and prev["batch"] == cls["batch"]
                and prev["section"] == cls["section"]
                and prev.get("subsection", "") == cls.get("subsection", "")
                and prev["instructor"] == cls["instructor"]
                and prev["classType"] == cls["classType"]
                and prev["endTime"] == cls["startTime"]
            )
            if is_same_meeting:
                prev["endTime"] = cls["endTime"]
                prev["rawSlot"] = f"{prev['startTime']}-{cls['endTime']}"
                continue

        merged.append(dict(cls))

    return merged

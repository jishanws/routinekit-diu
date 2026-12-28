"""
DIU Software Engineering (SWE) Routine Excel (.xlsx) Parser.
Uses Python stdlib (zipfile + xml.etree.ElementTree) with zero extra dependencies.
"""
import hashlib
import re
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from scraper.config import DAYS_MAP
from scraper.course_catalog import lookup_course_title
from scraper.parser import _to_24h, clean_text

XLSX_NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
TIME_RANGE_RE = re.compile(r"(\d{1,2})\s*[:.]\s*(\d{2})\s*[-–—]\s*(\d{1,2})\s*[:.]\s*(\d{2})")
SWE_COURSE_RE = re.compile(
    r"^([A-Z]{2,6}\s*\d{2,4}[A-Z]?)\s*-+\s*(\d{1,3}|UC|RE)\s*-+\s*([A-Z]{1,5})(\d{1,2})?$",
    re.IGNORECASE,
)
LAB_ROOM_RE = re.compile(r"\((?:COM\s+)?LAB\)", re.IGNORECASE)


def _col_to_index(col_letters: str) -> int:
    idx = 0
    for ch in col_letters.upper():
        idx = idx * 26 + (ord(ch) - ord("A") + 1)
    return idx - 1


def read_xlsx_sheet_rows(xlsx_path: Path) -> List[Dict[int, str]]:
    """Reads the first worksheet of an .xlsx file into a list of {col_idx: text} dicts."""
    with zipfile.ZipFile(xlsx_path) as z:
        shared: List[str] = []
        if "xl/sharedStrings.xml" in z.namelist():
            s_root = ET.fromstring(z.read("xl/sharedStrings.xml"))
            for si in s_root.findall("m:si", XLSX_NS):
                shared.append("".join(t.text or "" for t in si.findall(".//m:t", XLSX_NS)))

        sheets = sorted(
            n for n in z.namelist() if re.match(r"xl/worksheets/sheet\d+\.xml$", n)
        )
        if not sheets:
            raise ValueError(f"No worksheets found in {xlsx_path}")

        root = ET.fromstring(z.read(sheets[0]))
        rows: List[Dict[int, str]] = []
        for row_el in root.findall(".//m:sheetData/m:row", XLSX_NS):
            row_map: Dict[int, str] = {}
            for c_el in row_el.findall("m:c", XLSX_NS):
                ref = c_el.attrib.get("r", "")
                m = re.match(r"([A-Z]+)", ref)
                if not m:
                    continue
                col_idx = _col_to_index(m.group(1))
                cell_type = c_el.attrib.get("t")
                v_el = c_el.find("m:v", XLSX_NS)
                if v_el is not None and v_el.text is not None:
                    raw = shared[int(v_el.text)] if cell_type == "s" else v_el.text
                else:
                    is_el = c_el.find("m:is", XLSX_NS)
                    raw = (
                        "".join(x.text or "" for x in is_el.findall(".//m:t", XLSX_NS))
                        if is_el is not None
                        else ""
                    )
                text = clean_text(raw)
                if text:
                    row_map[col_idx] = text
            rows.append(row_map)
        return rows


def normalize_swe_room(raw_room: str) -> Tuple[str, bool]:
    """
    Cleans SWE room strings:
      '611.0' -> ('611', False)
      'Annex - 409 (LAB)' -> ('ANX-409', True)
      'G1-007 (COM LAB)' -> ('G1-007', True)
      'ONLINE' -> ('Online', False)
    """
    text = clean_text(raw_room)
    if not text:
        return "", False

    is_lab = bool(LAB_ROOM_RE.search(text) or "LAB" in text.upper())
    # Strip trailing ".0" from Excel numeric cells
    if re.match(r"^\d+\.0$", text):
        text = text[:-2]

    # Strip "(LAB)" / "(COM LAB)" suffix cleanly
    text = re.sub(r"\s*\((?:COM\s+)?LAB\)\s*$", "", text, flags=re.IGNORECASE).strip()
    text = re.sub(r"\s*-\s*", "-", text)

    if text.upper() == "ONLINE":
        return "Online", is_lab
    if text.upper().startswith("ANNEX-"):
        text = "ANX-" + text[6:]

    return text, is_lab


def parse_swe_course_cell(raw_cell: str) -> Optional[Dict[str, str]]:
    """
    Parses SWE course strings:
      'SE441-40-E' -> courseCode='SE 441', batch='40', section='E', subsection=''
      'SE233-44-G2' -> courseCode='SE 233', batch='44', section='G', subsection='G2'
      'DS423-41-DSF' -> courseCode='DS 423', batch='41', section='DSF', subsection=''
      'SE221-UC-A' -> courseCode='SE 221', batch='RE', section='UC_A', subsection=''
    """
    text = clean_text(raw_cell)
    if not text:
        return None

    m = SWE_COURSE_RE.match(text)
    if not m:
        return None

    raw_code = re.sub(r"\s+", "", m.group(1)).upper()
    code_split = re.match(r"^([A-Z]+)(\d+[A-Z]?)$", raw_code)
    course_code = f"{code_split.group(1)} {code_split.group(2)}" if code_split else raw_code

    batch_raw = m.group(2).upper()
    sec_letters = m.group(3).upper()
    sub_digits = m.group(4) or ""

    if batch_raw in {"UC", "RE"}:
        batch = "RE"
        section = f"{batch_raw}_{sec_letters}{sub_digits}" if batch_raw == "UC" else f"{sec_letters}{sub_digits}"
        subsection = ""
    else:
        batch = batch_raw
        section = sec_letters
        subsection = f"{sec_letters}{sub_digits}" if sub_digits else ""

    return {
        "courseCode": course_code,
        "batch": batch,
        "section": section,
        "subsection": subsection,
    }


def _generate_swe_class_id(
    day: str,
    start: str,
    room: str,
    course: str,
    batch: str,
    section: str,
    subsection: str,
) -> str:
    seed = f"SWE|{day}|{start}|{room}|{course}|{batch}|{section}|{subsection}"
    return "swe_" + hashlib.sha1(seed.encode("utf-8")).hexdigest()[:12]


def extract_swe_classes(
    xlsx_path: Path, diagnostics: Optional[Dict[str, Any]] = None
) -> List[Dict[str, Any]]:
    rows = read_xlsx_sheet_rows(xlsx_path)

    # Locate the "Course | Teacher" header row and the time-slot row above it
    header_idx: Optional[int] = None
    for i, row in enumerate(rows[:15]):
        vals = [v.lower() for v in row.values()]
        if vals.count("course") >= 3 and vals.count("teacher") >= 3:
            header_idx = i
            break

    if header_idx is None or header_idx == 0:
        raise ValueError("Could not locate SWE 'Course | Teacher' header row in worksheet.")

    time_row = rows[header_idx - 1]
    header_row = rows[header_idx]

    slots: List[Dict[str, Any]] = []
    for col_idx in sorted(header_row.keys()):
        if header_row[col_idx].lower() != "course":
            continue
        raw_time = time_row.get(col_idx, "")
        m = TIME_RANGE_RE.search(raw_time)
        if not m:
            continue
        sh, sm, eh, em = m.group(1), m.group(2), m.group(3), m.group(4)
        start_24 = _to_24h(sh, sm)
        end_24 = _to_24h(eh, em)
        if start_24 >= end_24:
            continue
        slots.append({
            "col_course": col_idx,
            "col_teacher": col_idx + 1,
            "start": start_24,
            "end": end_24,
            "raw": f"{int(sh):02d}:{int(sm):02d}-{int(eh):02d}:{int(em):02d}",
            "slot_index": len(slots),
        })

    if len(slots) < 4:
        raise ValueError(f"Found too few time slots ({len(slots)}) in SWE worksheet.")

    classes: List[Dict[str, Any]] = []
    unparsed_cells: List[Dict[str, Any]] = []
    current_day: Optional[str] = None

    for r_idx in range(header_idx + 1, len(rows)):
        row = rows[r_idx]
        if not row:
            continue

        col0 = row.get(0, "")
        col0_upper = col0.upper()

        # Check if this row is a Day banner (e.g. "Saturday")
        if col0_upper in DAYS_MAP:
            current_day = DAYS_MAP[col0_upper]
            continue

        if not current_day or not col0:
            continue
        if col0_upper in {"CLASS", "ROOM", "COURSE"}:
            continue

        room_name, is_lab_room = normalize_swe_room(col0)
        if not room_name:
            continue

        for slot in slots:
            course_raw = row.get(slot["col_course"], "")
            teacher_raw = row.get(slot["col_teacher"], "")
            if not course_raw:
                continue

            parsed = parse_swe_course_cell(course_raw)
            if not parsed:
                unparsed_cells.append({
                    "row": r_idx + 1,
                    "day": current_day,
                    "room": room_name,
                    "raw": course_raw,
                })
                continue

            course_title = lookup_course_title(parsed["courseCode"])
            is_lab = is_lab_room or ("lab" in course_title.lower())
            cls_obj: Dict[str, Any] = {
                "id": _generate_swe_class_id(
                    current_day,
                    slot["start"],
                    room_name,
                    parsed["courseCode"],
                    parsed["batch"],
                    parsed["section"],
                    parsed["subsection"],
                ),
                "courseCode": parsed["courseCode"],
                "courseTitle": course_title,
                "batch": parsed["batch"],
                "section": parsed["section"],
                "day": current_day,
                "startTime": slot["start"],
                "endTime": slot["end"],
                "room": room_name,
                "instructor": teacher_raw.strip() or "-",
                "classType": "lab" if is_lab else "theory",
                "rawSlot": slot["raw"],
                "slotIndex": slot["slot_index"],
            }
            if parsed["subsection"]:
                cls_obj["subsection"] = parsed["subsection"]

            classes.append(cls_obj)

    if diagnostics is not None:
        diagnostics["unparsed_cells"] = unparsed_cells
        diagnostics["slots_detected"] = len(slots)

    return classes


def merge_consecutive_swe_slots(classes: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Merges consecutive 90-minute slots for the exact same class meeting (e.g. 3h labs)."""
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
            if (
                prev["day"] == cls["day"]
                and prev["room"] == cls["room"]
                and prev["courseCode"] == cls["courseCode"]
                and prev["batch"] == cls["batch"]
                and prev["section"] == cls["section"]
                and prev.get("subsection", "") == cls.get("subsection", "")
                and prev["instructor"] == cls["instructor"]
                and prev["endTime"] == cls["startTime"]
            ):
                prev["endTime"] = cls["endTime"]
                prev["rawSlot"] = f"{prev['startTime']}-{cls['endTime']}"
                # A 3-hour consecutive block in SWE is typically a lab/sessional
                if prev["classType"] == "theory":
                    prev["classType"] = "lab"
                continue
        merged.append(dict(cls))

    return merged

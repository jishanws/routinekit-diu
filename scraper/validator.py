import re
from typing import List, Dict, Any, Optional, Tuple
from scraper.config import DAYS_MAP, get_department_config

REQUIRED_ACADEMIC_DAYS = {"Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"}


def _to_minutes(t: str) -> int:
    h, m = t.split(":")
    return int(h) * 60 + int(m)


def validate_routine_dataset(
    classes: List[Dict[str, Any]],
    diagnostics: Optional[Dict[str, Any]] = None,
    dept_id: str = "cse",
) -> Tuple[bool, Dict[str, Any]]:
    """
    Validates parsed routine dataset against strict integrity rules before publishing.
    Returns (is_valid, validation_report).
    """
    dept_cfg = get_department_config(dept_id)
    required_days = set(dept_cfg.get("required_days", REQUIRED_ACADEMIC_DAYS))
    min_classes = int(dept_cfg.get("min_classes", 400))

    errors: List[str] = []
    warnings: List[str] = []

    if not classes:
        return False, {"error": "Routine dataset is completely empty."}

    # 1. Minimum class count sanity threshold
    if len(classes) < min_classes:
        errors.append(f"Class count ({len(classes)}) is suspiciously low (< {min_classes}).")

    # 2. Required academic days must be present
    present_days = {c.get("day") for c in classes}
    missing_days = sorted(required_days - present_days)
    if missing_days:
        errors.append(f"Missing academic days in parsed routine: {missing_days}")

    valid_days = set(DAYS_MAP.values())
    time_regex = re.compile(r"^\d{2}:\d{2}$")
    # Support both standard letter+digit codes (CSE 311, EEE 101) and BNQF numeric codes (0713-325)
    course_regex = re.compile(r"^([A-Z]{2,6}\s*-?\s*\d{3,4}|\d{4}-\d{3,4})$", re.I)

    seen_ids = set()
    duplicate_ids = 0
    seen_meetings = set()
    duplicates_count = 0
    general_batch_count = 0
    room_schedule: Dict[Tuple[str, str], List[Dict[str, Any]]] = {}

    for idx, cls in enumerate(classes):
        required_fields = ["id", "courseCode", "day", "startTime", "endTime", "room", "batch", "section", "classType"]
        missing = [f for f in required_fields if not cls.get(f)]
        if missing:
            errors.append(f"Item #{idx} missing required fields: {missing} (Course: {cls.get('courseCode')})")

        cls_id = cls.get("id")
        if cls_id in seen_ids:
            duplicate_ids += 1
        seen_ids.add(cls_id)

        day = cls.get("day")
        if day not in valid_days:
            errors.append(f"Item #{idx} has invalid day '{day}'")

        start = cls.get("startTime", "")
        end = cls.get("endTime", "")
        if not time_regex.match(start) or not time_regex.match(end):
            errors.append(f"Item #{idx} has malformed time: {start} - {end}")
        elif start >= end:
            errors.append(f"Item #{idx} start time ({start}) is not before end time ({end})")
        elif day in valid_days and cls.get("room"):
            room_upper = cls["room"].strip().upper()
            if room_upper != "ONLINE":
                room_key = (day, room_upper)
                room_schedule.setdefault(room_key, []).append(cls)

        code = cls.get("courseCode", "")
        if not course_regex.match(code):
            warnings.append(f"Item #{idx} has non-standard course code: '{code}'")

        if cls.get("batch") == "General":
            general_batch_count += 1

        dup_key = (
            cls.get("day"),
            cls.get("startTime"),
            cls.get("room"),
            cls.get("courseCode"),
            cls.get("batch"),
            cls.get("section"),
            cls.get("subsection", ""),
        )
        if dup_key in seen_meetings:
            duplicates_count += 1
        seen_meetings.add(dup_key)

    # 3. Reject duplicate class IDs
    if duplicate_ids > 0:
        errors.append(f"Found {duplicate_ids} duplicate class IDs.")

    # 4. Detect same-room, same-time double bookings (excluding co-taught same course + teacher stacked cells)
    room_clashes = 0
    for (day, room), slot_list in room_schedule.items():
        if len(slot_list) < 2:
            continue
        for i in range(len(slot_list)):
            for j in range(i + 1, len(slot_list)):
                a, b = slot_list[i], slot_list[j]
                if max(_to_minutes(a["startTime"]), _to_minutes(b["startTime"])) < min(
                    _to_minutes(a["endTime"]), _to_minutes(b["endTime"])
                ):
                    # Combined/stacked sections sharing the exact same course & instructor in one room
                    if (
                        a.get("courseCode") == b.get("courseCode")
                        and a.get("instructor") == b.get("instructor")
                    ):
                        continue
                    room_clashes += 1

    if room_clashes > 10:
        errors.append(f"Anomalously high same-room double bookings ({room_clashes}) — possible PDF column shift.")
    elif room_clashes > 0:
        warnings.append(f"Detected {room_clashes} same-room overlapping bookings.")

    # 5. Flag excessive General fallback sections
    if general_batch_count > 10:
        warnings.append(f"High 'General' fallback batch count ({general_batch_count}) — check section regexes.")

    # 6. Check unparsed course-like cells reported by parser
    unparsed_cells = (diagnostics or {}).get("unparsed_cells", [])
    if len(unparsed_cells) > 15:
        errors.append(f"Too many unparsed course cells ({len(unparsed_cells)}) — PDF format may have changed.")
    elif unparsed_cells:
        warnings.append(f"{len(unparsed_cells)} course-like cells could not be parsed.")

    if duplicates_count > 50:
        errors.append(f"Anomalously high duplicate count: {duplicates_count}")
    elif duplicates_count > 0:
        warnings.append(f"Found {duplicates_count} repeated meetings.")

    is_valid = len(errors) == 0

    report = {
        "is_valid": is_valid,
        "department": dept_cfg["code"],
        "total_classes": len(classes),
        "unique_batches": len(set(c.get("batch") for c in classes)),
        "unique_sections": len(set(f"{c.get('batch')}_{c.get('section')}" for c in classes)),
        "unique_courses": len(set(c.get("courseCode") for c in classes)),
        "duplicates_count": duplicates_count,
        "duplicate_ids": duplicate_ids,
        "room_clashes": room_clashes,
        "general_batch_count": general_batch_count,
        "unparsed_cells_count": len(unparsed_cells),
        "errors": errors[:50],
        "warnings": warnings[:50],
    }

    return is_valid, report

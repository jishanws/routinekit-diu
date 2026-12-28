#!/usr/bin/env python3
"""
Unit & regression tests for the DIU CSE PDF scraper parser and validator.
Uses Python stdlib only so it runs in any environment without pdfplumber.
"""
import sys
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from scraper.parser import (
    parse_course_cell,
    parse_section_info,
    extract_slot_mappings_from_row,
    merge_consecutive_lab_slots,
    is_lab_cell,
)
from scraper.validator import validate_routine_dataset
from scraper.eee_parser import (
    normalize_eee_room,
    parse_eee_lts,
    parse_eee_course_cell,
    merge_consecutive_eee_slots,
)
from scraper.swe_parser import (
    normalize_swe_room,
    parse_swe_course_cell,
    merge_consecutive_swe_slots,
)


class TestScraperParser(unittest.TestCase):
    def test_parse_course_cell_standard_and_unclosed(self):
        self.assertEqual(parse_course_cell("CSE311(64_D)"), ("CSE 311", "64_D"))
        self.assertEqual(parse_course_cell("CSE 311(64_D1)"), ("CSE 311", "64_D1"))
        self.assertEqual(parse_course_cell("CSE223(RE_A(3C))"), ("CSE 223", "RE_A(3C)"))
        # Unclosed trailing paren from PDF margin clip
        self.assertEqual(parse_course_cell("CSE416(RE_A(2C"), ("CSE 416", "RE_A(2C)"))
        self.assertEqual(parse_course_cell("CSE124(RE_A1(1.5C"), ("CSE 124", "RE_A1(1.5C)"))
        self.assertEqual(parse_course_cell("Course"), (None, None))

    def test_parse_section_info_retake_labs_never_leak_to_general(self):
        # Regular cohort & subsection
        s1 = parse_section_info("64_D")
        self.assertEqual((s1["batch"], s1["section"], s1["subsection"]), ("64", "D", ""))

        s2 = parse_section_info("67_F2")
        self.assertEqual((s2["batch"], s2["section"], s2["subsection"]), ("67", "F", "F2"))

        # Standard 3C retake
        s3 = parse_section_info("RE_A(3C)")
        self.assertEqual((s3["batch"], s3["section"], s3["subsection"]), ("RE", "A", "3C"))

        # Retake labs with subsection digits & distinct credits
        s4 = parse_section_info("RE_A1(1.5C)")
        self.assertEqual((s4["batch"], s4["section"], s4["subsection"]), ("RE", "A1(1.5C)", "1.5C"))

        s5 = parse_section_info("RE_A1(1C)")
        self.assertEqual((s5["batch"], s5["section"], s5["subsection"]), ("RE", "A1(1C)", "1C"))
        self.assertNotEqual(s4["section"], s5["section"])

        # Unclosed parenthesis retake
        s6 = parse_section_info("RE_A(2C")
        self.assertEqual((s6["batch"], s6["section"], s6["subsection"]), ("RE", "A(2C)", "2C"))

        # Batch-prefixed retake
        s7 = parse_section_info("63_RE_A")
        self.assertEqual((s7["batch"], s7["section"]), ("RE", "63_A"))

    def test_dynamic_slot_header_detection(self):
        # Simulate a Ramadan / revised time slot header row
        ramadan_row = [
            "08:30-09:40", "", "",
            "09:40-10:50", "", "",
            "10:50-12:00", "", "",
            "12:00-01:10", "", "",
            "01:10-02:20", "", "",
            "02:20-03:30", "", "",
        ]
        slots = extract_slot_mappings_from_row(ramadan_row)
        self.assertIsNotNone(slots)
        self.assertEqual(len(slots), 6)
        self.assertEqual(slots[0]["start"], "08:30")
        self.assertEqual(slots[0]["end"], "09:40")
        self.assertEqual(slots[3]["start"], "12:00")
        self.assertEqual(slots[3]["end"], "13:10")
        self.assertEqual(slots[5]["end"], "15:30")

    def test_is_lab_cell_uses_room_and_catalog(self):
        self.assertTrue(is_lab_cell("G1-011 (COM LAB)", "CSE 311"))
        self.assertTrue(is_lab_cell("KT-501(A)", "CSE 324"))  # Operating Systems Lab
        self.assertFalse(is_lab_cell("KT-303", "CSE 323"))    # Operating Systems (theory)

    def test_validator_catches_missing_days_and_room_clashes(self):
        sample_classes = [
            {
                "id": f"id_{i}",
                "courseCode": "CSE 311",
                "day": "Monday",
                "startTime": "08:30",
                "endTime": "10:00",
                "room": f"KT-{100 + i}",
                "batch": "66",
                "section": "A",
                "subsection": "",
                "classType": "theory",
            }
            for i in range(420)
        ]
        is_valid, report = validate_routine_dataset(sample_classes)
        self.assertFalse(is_valid)
        self.assertTrue(any("Missing academic days" in e for e in report["errors"]))

        # Unparsed cell threshold
        is_valid2, report2 = validate_routine_dataset(
            sample_classes,
            diagnostics={"unparsed_cells": [{"raw": f"BAD{i}"} for i in range(20)]},
        )
        self.assertFalse(is_valid2)
        self.assertTrue(any("Too many unparsed course cells" in e for e in report2["errors"]))

    def test_eee_parser_helpers_and_merging(self):
        self.assertEqual(normalize_eee_room("301"), "EEE-301")
        self.assertEqual(normalize_eee_room("Civil-A (303) Chemistry Lab"), "CIVIL-A (303) CHEMISTRY LAB")
        self.assertEqual(parse_eee_lts("2-2 B"), ("2-2", "B", ""))
        self.assertEqual(parse_eee_lts("1-2 E1"), ("1-2", "E", "E1"))
        self.assertEqual(parse_eee_lts("3-2 R"), ("3-2", "RE", ""))
        self.assertEqual(parse_eee_course_cell("0713-325 D"), ("0713-325", "D"))
        self.assertEqual(parse_eee_course_cell("0713-224 B1"), ("0713-224", "B1"))

        raw = [
            {
                "id": "a",
                "courseCode": "0713-224",
                "batch": "2-2",
                "section": "B",
                "subsection": "B1",
                "day": "Sunday",
                "startTime": "09:30",
                "endTime": "10:30",
                "room": "EEE-101",
                "instructor": "SH",
                "classType": "lab",
                "rawSlot": "09:30-10:30",
            },
            {
                "id": "b",
                "courseCode": "0713-224",
                "batch": "2-2",
                "section": "B",
                "subsection": "B1",
                "day": "Sunday",
                "startTime": "10:30",
                "endTime": "11:30",
                "room": "EEE-101",
                "instructor": "SH",
                "classType": "lab",
                "rawSlot": "10:30-11:30",
            },
        ]
        merged = merge_consecutive_eee_slots(raw)
        self.assertEqual(len(merged), 1)
        self.assertEqual(merged[0]["startTime"], "09:30")
        self.assertEqual(merged[0]["endTime"], "11:30")

    def test_swe_parser_helpers_and_merging(self):
        self.assertEqual(normalize_swe_room("611.0"), ("611", False))
        self.assertEqual(normalize_swe_room("Annex - 409 (LAB)"), ("ANX-409", True))
        self.assertEqual(normalize_swe_room("ONLINE"), ("Online", False))
        self.assertEqual(
            parse_swe_course_cell("SE441-40-E"),
            {"courseCode": "SE 441", "batch": "40", "section": "E", "subsection": ""},
        )
        self.assertEqual(
            parse_swe_course_cell("SE233-44-G2"),
            {"courseCode": "SE 233", "batch": "44", "section": "G", "subsection": "G2"},
        )
        self.assertEqual(
            parse_swe_course_cell("DS423-41-DSF"),
            {"courseCode": "DS 423", "batch": "41", "section": "DSF", "subsection": ""},
        )
        self.assertEqual(
            parse_swe_course_cell("SE221-UC-A"),
            {"courseCode": "SE 221", "batch": "RE", "section": "UC_A", "subsection": ""},
        )


if __name__ == "__main__":
    unittest.main(verbosity=2)

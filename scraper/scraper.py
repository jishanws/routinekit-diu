import argparse
import json
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path

# Ensure repo root is on sys.path
REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from scraper.config import DEPARTMENTS, LAST_GOOD_DIR, get_department_config
from scraper.downloader import (
    discover_latest_routine_notice,
    download_routine_pdf,
    get_last_known_good_pdf,
)
from scraper.parser import extract_raw_classes, merge_consecutive_lab_slots
from scraper.eee_parser import extract_eee_classes, merge_consecutive_eee_slots
from scraper.swe_parser import extract_swe_classes, merge_consecutive_swe_slots
from scraper.validator import validate_routine_dataset
from scraper.publish import publish_success_dataset, record_failure_status


def run_pipeline(dept_id: str = "cse", local_pdf: str | None = None) -> int:
    dept_cfg = get_department_config(dept_id)
    dept_key = dept_cfg["id"]
    dept_code = dept_cfg["code"]

    now_iso = datetime.now(timezone.utc).isoformat()
    metadata = {
        "fetched_at": now_iso,
        "routine_version": "V1.0",
        "notice_url": "",
        "pdf_url": "",
        "checksum": "",
    }

    temp_pdf_path = None

    try:
        if local_pdf:
            pdf_path = Path(local_pdf)
            if not pdf_path.exists():
                raise FileNotFoundError(f"Specified local PDF not found: {local_pdf}")
            print(f"[{dept_code}] Using provided local PDF: {pdf_path}")
            metadata["routine_version"] = "V5.0" if dept_key == "eee" else "V5.1"
            metadata["checksum"] = "local-file-checksum"
        else:
            try:
                notice_info = discover_latest_routine_notice(dept_id=dept_key)
                metadata["notice_url"] = notice_info["notice_url"]
                metadata["pdf_url"] = notice_info["pdf_url"]
                metadata["routine_version"] = notice_info["routine_version"]

                suffix = dept_cfg.get("file_ext", ".pdf")
                with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
                    temp_pdf_path = Path(tmp.name)

                download_res = download_routine_pdf(notice_info["pdf_url"], temp_pdf_path)
                pdf_path = temp_pdf_path
                metadata["checksum"] = download_res["checksum"]

            except Exception as net_err:
                print(f"[{dept_code}] Online discovery/download failed: {net_err}")
                print(f"[{dept_code}] Checking for last-known-good local fallback...")
                fallback_pdf = get_last_known_good_pdf(dept_id=dept_key)
                if not fallback_pdf or not fallback_pdf.exists():
                    raise RuntimeError(
                        f"[{dept_code}] Online fetch failed and no fallback PDF found. Reason: {net_err}"
                    )
                pdf_path = fallback_pdf
                last_good_json = LAST_GOOD_DIR / dept_key / "last_known_good.json"
                if not last_good_json.exists() and dept_key == "cse":
                    last_good_json = LAST_GOOD_DIR / "last_known_good.json"
                if last_good_json.exists():
                    try:
                        prev_data = json.loads(last_good_json.read_text(encoding="utf-8"))
                        if prev_data.get("routine_version"):
                            metadata["routine_version"] = prev_data["routine_version"]
                        if prev_data.get("source_checksum"):
                            metadata["checksum"] = prev_data["source_checksum"]
                    except Exception:
                        pass
                print(
                    f"[{dept_code}] Proceeding with fallback PDF: {pdf_path} (version {metadata['routine_version']})"
                )

        # 1. Department-specific Table Extraction & Lab Merging
        diagnostics: dict = {}
        teachers = None
        if dept_key == "eee":
            raw_classes, teachers = extract_eee_classes(pdf_path, diagnostics=diagnostics)
            classes = merge_consecutive_eee_slots(raw_classes)
        elif dept_key == "swe":
            raw_classes = extract_swe_classes(pdf_path, diagnostics=diagnostics)
            classes = merge_consecutive_swe_slots(raw_classes)
        else:
            raw_classes = extract_raw_classes(pdf_path, diagnostics=diagnostics)
            classes = merge_consecutive_lab_slots(raw_classes)

        # 2. Validation
        is_valid, report = validate_routine_dataset(
            classes, diagnostics=diagnostics, dept_id=dept_key
        )
        print(f"[{dept_code}] Validation Result: Valid={is_valid}")
        print(
            f"[{dept_code}] Total Classes: {report['total_classes']}, "
            f"Cohorts: {report['unique_batches']}, Sections: {report['unique_sections']}, "
            f"Unparsed: {report['unparsed_cells_count']}, Clashes: {report['room_clashes']}"
        )
        if report.get("warnings"):
            print(f"[{dept_code}] Warnings: {report['warnings'][:5]}")

        if not is_valid:
            error_details = "; ".join(report.get("errors", ["Validation failure"]))
            raise ValueError(f"[{dept_code}] Routine validation failed: {error_details}")

        # 3. Atomic Publish
        publish_success_dataset(
            classes, metadata, pdf_path, dept_id=dept_key, teachers=teachers
        )
        print(f"[{dept_code}] Scraper pipeline completed successfully!")
        return 0

    except Exception as e:
        error_msg = str(e)
        print(f"[{dept_code}] Scraper error encountered: {error_msg}", file=sys.stderr)
        record_failure_status(error_msg, dept_id=dept_key)
        return 1

    finally:
        if temp_pdf_path and temp_pdf_path.exists():
            try:
                temp_pdf_path.unlink()
            except Exception:
                pass


def main():
    parser = argparse.ArgumentParser(description="DIU Multi-Department Routine Scraper & Parser")
    parser.add_argument(
        "--dept",
        type=str,
        default="all",
        help="Department to scrape: cse, eee, or all (default: all)",
    )
    parser.add_argument("--local-pdf", type=str, help="Path to local routine PDF to parse")
    args = parser.parse_args()

    dept_arg = args.dept.strip().lower()
    if dept_arg == "all":
        if args.local_pdf:
            print("Error: --local-pdf requires a specific --dept (e.g. --dept eee)", file=sys.stderr)
            sys.exit(1)
        exit_codes = [run_pipeline(dept_id=d) for d in DEPARTMENTS.keys()]
        sys.exit(0 if all(code == 0 for code in exit_codes) else 1)

    exit_code = run_pipeline(dept_id=dept_arg, local_pdf=args.local_pdf)
    sys.exit(exit_code)


if __name__ == "__main__":
    main()

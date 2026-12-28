import json
import shutil
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, Any, List, Optional

from scraper.config import (
    DEPARTMENTS,
    DEPARTMENTS_DATA_DIR,
    LAST_GOOD_DIR,
    PUBLIC_DATA_DIR,
    SEMESTER_CONFIG,
    get_department_config,
)


def _write_departments_manifest() -> None:
    """Writes public/data/departments.json summarizing all published departments."""
    items = []
    for dept_id, cfg in DEPARTMENTS.items():
        dept_dir = DEPARTMENTS_DATA_DIR / dept_id
        status_file = dept_dir / "status.json"
        routine_file = dept_dir / "routine-latest.json"

        # Fall back to legacy root files for CSE if not yet mirrored
        if not routine_file.exists() and dept_id == "cse" and (PUBLIC_DATA_DIR / "routine-latest.json").exists():
            routine_file = PUBLIC_DATA_DIR / "routine-latest.json"
            status_file = PUBLIC_DATA_DIR / "status.json"

        if not routine_file.exists():
            continue

        version = ""
        total_classes = 0
        if status_file.exists():
            try:
                st = json.loads(status_file.read_text(encoding="utf-8"))
                version = st.get("current_version", "")
                total_classes = st.get("total_classes", 0)
            except Exception:
                pass

        items.append({
            "id": cfg["id"],
            "code": cfg["code"],
            "name": cfg["name"],
            "short_name": cfg["short_name"],
            "cohort_label": cfg["cohort_label"],
            "routine_url": f"/data/departments/{dept_id}/routine-latest.json",
            "status_url": f"/data/departments/{dept_id}/status.json",
            "routine_version": version,
            "total_classes": total_classes,
            "academic_days": cfg["required_days"],
            "slots": cfg["slots"],
        })

    manifest = {
        "schema_version": "1.0",
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "departments": items,
    }
    (PUBLIC_DATA_DIR / "departments.json").write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )


def publish_success_dataset(
    classes: List[Dict[str, Any]],
    metadata: Dict[str, Any],
    pdf_path: Path,
    dept_id: str = "cse",
    teachers: Optional[Dict[str, Dict[str, str]]] = None,
) -> None:
    dept_cfg = get_department_config(dept_id)
    dept_key = dept_cfg["id"]
    dept_code = dept_cfg["code"]

    dept_public_dir = DEPARTMENTS_DATA_DIR / dept_key
    dept_last_good_dir = LAST_GOOD_DIR / dept_key

    PUBLIC_DATA_DIR.mkdir(parents=True, exist_ok=True)
    dept_public_dir.mkdir(parents=True, exist_ok=True)
    dept_last_good_dir.mkdir(parents=True, exist_ok=True)

    now_iso = datetime.now(timezone.utc).isoformat()

    published_routine: Dict[str, Any] = {
        "schema_version": "1.0",
        "department": dept_code,
        "department_name": dept_cfg["name"],
        "cohort_label": dept_cfg["cohort_label"],
        "semester_id": SEMESTER_CONFIG["id"],
        "semester_label": SEMESTER_CONFIG["label"],
        "start_date": SEMESTER_CONFIG["start_date"],
        "end_date": SEMESTER_CONFIG["end_date"],
        "timezone": SEMESTER_CONFIG["timezone"],
        "routine_version": metadata.get("routine_version", "V1.0"),
        "source_notice_url": metadata.get("notice_url", ""),
        "source_pdf_url": metadata.get("pdf_url", ""),
        "fetched_at": metadata.get("fetched_at", now_iso),
        "published_at": now_iso,
        "source_checksum": metadata.get("checksum", ""),
        "classes": [
            {k: v for k, v in c.items() if not k.startswith("_")}
            for c in classes
        ],
    }
    if teachers:
        published_routine["teachers"] = teachers

    routine_json_text = json.dumps(published_routine, indent=2, ensure_ascii=False)

    # 1. Write per-department routine-latest.json and last_known_good.json
    target_dept_json = dept_public_dir / "routine-latest.json"
    target_dept_json.write_text(routine_json_text, encoding="utf-8")
    (dept_last_good_dir / "last_known_good.json").write_text(routine_json_text, encoding="utf-8")

    # 2. Backup source file (PDF or XLSX) per-department
    if pdf_path.exists():
        ext = dept_cfg.get("file_ext", pdf_path.suffix or ".pdf")
        target_last_good = dept_last_good_dir / f"last_known_good{ext}"
        if pdf_path.resolve() != target_last_good.resolve():
            shutil.copy2(pdf_path, target_last_good)
        target_public_pdf = dept_public_dir / f"routine-latest{ext}"
        if pdf_path.resolve() != target_public_pdf.resolve():
            shutil.copy2(pdf_path, target_public_pdf)

    # 3. Write per-department status.json
    status_data = {
        "department": dept_code,
        "current_version": metadata.get("routine_version", "V1.0"),
        "semester_id": SEMESTER_CONFIG["id"],
        "semester_label": SEMESTER_CONFIG["label"],
        "source_date": datetime.now().strftime("%Y-%m-%d"),
        "last_successful_refresh": now_iso,
        "is_stale": False,
        "under_review": False,
        "total_classes": len(classes),
        "notes": f"Successfully parsed and published from DIU {dept_code} notice ({metadata.get('routine_version', '')}).",
    }
    status_text = json.dumps(status_data, indent=2, ensure_ascii=False)
    (dept_public_dir / "status.json").write_text(status_text, encoding="utf-8")

    # 4. Backward-compatible root publish for CSE
    if dept_cfg.get("legacy_root_publish"):
        (PUBLIC_DATA_DIR / "routine-latest.json").write_text(routine_json_text, encoding="utf-8")
        (LAST_GOOD_DIR / "last_known_good.json").write_text(routine_json_text, encoding="utf-8")
        (PUBLIC_DATA_DIR / "status.json").write_text(status_text, encoding="utf-8")
        if pdf_path.exists():
            legacy_lg_pdf = LAST_GOOD_DIR / "last_known_good.pdf"
            if pdf_path.resolve() != legacy_lg_pdf.resolve():
                shutil.copy2(pdf_path, legacy_lg_pdf)
            legacy_pub_pdf = PUBLIC_DATA_DIR / "routine-latest.pdf"
            if pdf_path.resolve() != legacy_pub_pdf.resolve():
                shutil.copy2(pdf_path, legacy_pub_pdf)

    _write_departments_manifest()
    print(f"Successfully published {len(classes)} {dept_code} classes to {target_dept_json}")


def record_failure_status(error_message: str, dept_id: str = "cse") -> None:
    """
    On failure, preserves existing routine-latest.json and flags under_review / is_stale in status.json
    """
    dept_cfg = get_department_config(dept_id)
    dept_key = dept_cfg["id"]
    dept_code = dept_cfg["code"]

    dept_public_dir = DEPARTMENTS_DATA_DIR / dept_key
    dept_public_dir.mkdir(parents=True, exist_ok=True)
    status_file = dept_public_dir / "status.json"

    prev_status = {}
    if status_file.exists():
        try:
            prev_status = json.loads(status_file.read_text(encoding="utf-8"))
        except Exception:
            pass

    status_data = {
        "department": dept_code,
        "current_version": prev_status.get("current_version", "V1.0"),
        "semester_id": prev_status.get("semester_id", SEMESTER_CONFIG["id"]),
        "semester_label": prev_status.get("semester_label", SEMESTER_CONFIG["label"]),
        "source_date": prev_status.get("source_date", datetime.now().strftime("%Y-%m-%d")),
        "last_successful_refresh": prev_status.get("last_successful_refresh", ""),
        "is_stale": True,
        "under_review": True,
        "error_reason": error_message,
        "notes": f"Scraper failure encountered for {dept_code}: {error_message}. Preserving previous good dataset.",
    }

    status_text = json.dumps(status_data, indent=2, ensure_ascii=False)
    status_file.write_text(status_text, encoding="utf-8")

    if dept_cfg.get("legacy_root_publish"):
        (PUBLIC_DATA_DIR / "status.json").write_text(status_text, encoding="utf-8")

    print(f"Recorded {dept_code} failure status without overwriting routine dataset: {error_message}")

#!/usr/bin/env python3
"""
DIU Official Faculty Directory Enricher (CSE + EEE).
Fetches public faculty profiles from faculty.daffodilvarsity.edu.bd and
matches them to routine teacher initials with strict zero-guessing rules:
  1. Verified overrides (src/data/teacher-overrides.json)
  2. Exact PDF teacher directory match (EEE pages 6-7 -> email/name -> portal photo & designation)
  3. Unique unambiguous acronym match (CSE -> only when exactly 1 faculty member matches)
Personal phone numbers are intentionally omitted for privacy.
"""
import argparse
import concurrent.futures
import json
import re
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Set
from urllib.parse import urljoin

import requests
import urllib3
from bs4 import BeautifulSoup

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from scraper.config import DEPARTMENTS, DEPARTMENTS_DATA_DIR, get_department_config

urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

FACULTY_BASE = "https://faculty.daffodilvarsity.edu.bd"
OVERRIDES_PATH = REPO_ROOT / "src" / "data" / "teacher-overrides.json"

SESSION = requests.Session()
SESSION.headers.update({
    "User-Agent": "Mozilla/5.0 (compatible; RoutineKit/1.0; +https://github.com/jishanws/routinekit-diu)"
})

TITLE_PREFIX_RE = re.compile(
    r"^(?:(?:professor|prof\.?|associate\s+prof\.?|assistant\s+prof\.?|dr\.?|mr\.?|ms\.?|mrs\.?|engr\.?)\s+)+",
    re.IGNORECASE,
)
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@(?:daffodilvarsity\.edu\.bd|diu\.edu\.bd)", re.IGNORECASE)


def normalize_name(name: str) -> str:
    cleaned = TITLE_PREFIX_RE.sub("", name.strip())
    cleaned = re.sub(r"[^a-zA-Z\s]", " ", cleaned)
    return re.sub(r"\s+", " ", cleaned).strip().lower()


def clean_display_name(name: str) -> str:
    return re.sub(r"\s+", " ", (name or "").strip())


def generate_acronyms(full_name: str) -> tuple[Set[str], Set[str]]:
    """
    Returns (primary_acronyms, secondary_acronyms) for a faculty member's full name.
    - primary: exact first-letter acronym of all name words (splitting spaces & hyphens)
    - secondary: acronym dropping common prefix 'Md' / 'Mohammad' / 'Muhammad' / 'M'
    """
    stripped = TITLE_PREFIX_RE.sub("", full_name.strip())
    # Split on spaces and hyphens
    tokens = [t for t in re.split(r"[\s\-]+", stripped) if re.search(r"[A-Za-z]", t)]
    # Clean punctuation from each token
    words = [re.sub(r"[^A-Za-z]", "", t) for t in tokens]
    words = [w for w in words if w]

    if not words:
        return set(), set()

    primary: Set[str] = set()
    secondary: Set[str] = set()

    full_acr = "".join(w[0].upper() for w in words)
    if len(full_acr) >= 2:
        primary.add(full_acr)

    # Also handle space-only split (keeping hyphenated surname as one word, e.g. Al-Amin -> A)
    space_words = [re.sub(r"[^A-Za-z]", "", t) for t in stripped.split() if re.search(r"[A-Za-z]", t)]
    space_words = [w for w in space_words if w]
    if len(space_words) >= 2:
        primary.add("".join(w[0].upper() for w in space_words))

    # Secondary: drop leading Md / Mohammad / Muhammad / M
    if words[0].lower() in {"md", "mohammad", "mohammed", "muhammad", "m", "mst", "most"} and len(words) >= 3:
        secondary.add("".join(w[0].upper() for w in words[1:]))
    if space_words and space_words[0].lower() in {"md", "mohammad", "mohammed", "muhammad", "m", "mst", "most"} and len(space_words) >= 3:
        secondary.add("".join(w[0].upper() for w in space_words[1:]))

    return primary, secondary


def scrape_portal_department(slug: str) -> List[Dict[str, str]]:
    """
    Scrapes all paginated faculty cards from faculty.daffodilvarsity.edu.bd/teachers/<slug>.
    """
    people: List[Dict[str, str]] = []
    seen_profiles: Set[str] = set()

    for offset in range(0, 600, 20):
        url = (
            f"{FACULTY_BASE}/teachers/{slug}/{offset}"
            if offset > 0
            else f"{FACULTY_BASE}/teachers/{slug}.html"
        )
        try:
            resp = SESSION.get(url, timeout=20, verify=False)
            if resp.status_code != 200:
                break
        except Exception as err:
            print(f"  Warning: failed to fetch {url}: {err}")
            break

        soup = BeautifulSoup(resp.text, "html.parser")
        cards = soup.select("li.item")
        added_this_page = 0

        for card in cards:
            link = card.select_one("h3 a")
            if not link:
                continue
            href = urljoin(FACULTY_BASE, link.get("href", "").strip())
            if not href or href in seen_profiles:
                continue
            seen_profiles.add(href)

            name = clean_display_name(link.get_text(" ", strip=True))
            h4 = card.select_one("h4")
            designation = clean_display_name(h4.get_text(" ", strip=True)) if h4 else ""

            img = card.select_one("img")
            photo_url = ""
            if img and img.get("src"):
                src = urljoin(FACULTY_BASE, img.get("src", "").strip())
                if "no-image" not in src.lower() and "default" not in src.lower():
                    photo_url = src

            if name:
                people.append({
                    "name": name,
                    "designation": designation,
                    "photoUrl": photo_url,
                    "profileUrl": href,
                })
                added_this_page += 1

        if added_this_page == 0:
            break
        time.sleep(0.08)

    return people


def fetch_profile_email(profile_url: str) -> str:
    """Fetches official DIU email from an individual faculty profile page."""
    if not profile_url:
        return ""
    try:
        resp = SESSION.get(profile_url, timeout=15, verify=False)
        if resp.status_code != 200:
            return ""
        matches = EMAIL_RE.findall(resp.text)
        if matches:
            # Prefer personal faculty email over generic head/office email when multiple exist
            for m in matches:
                if not m.lower().startswith(("head", "info", "admission", "office")):
                    return m.lower()
            return matches[0].lower()
    except Exception:
        return ""
    return ""


def enrich_department_teachers(dept_id: str, fetch_emails: bool = True) -> Dict[str, Any]:
    dept_cfg = get_department_config(dept_id)
    dept_key = dept_cfg["id"]
    dept_code = dept_cfg["code"]
    dept_name = dept_cfg["name"]

    routine_path = DEPARTMENTS_DATA_DIR / dept_key / "routine-latest.json"
    if not routine_path.exists():
        raise FileNotFoundError(f"Routine JSON not found for {dept_code}: {routine_path}")

    routine = json.loads(routine_path.read_text(encoding="utf-8"))
    pdf_teachers: Dict[str, Dict[str, str]] = routine.get("teachers") or {}

    # Collect all unique non-empty instructor initials appearing in classes
    routine_initials: Set[str] = set()
    for cls in routine.get("classes", []):
        raw_inst = (cls.get("instructor") or "").strip()
        if not raw_inst or raw_inst == "-" or raw_inst.upper() == "TBA":
            continue
        # Split multi-instructor tokens cleanly
        for part in re.split(r"[,/&+]+", raw_inst):
            token = part.strip()
            if token and token != "-" and token.upper() != "TBA":
                routine_initials.add(token)

    print(f"[{dept_code}] Routine has {len(routine_initials)} unique teacher initials.")
    print(f"[{dept_code}] Fetching official DIU faculty directory ({dept_key})...")
    portal_people = scrape_portal_department(dept_key)
    print(f"[{dept_code}] Fetched {len(portal_people)} official faculty profiles from DIU portal.")

    # Load optional manual overrides
    overrides: Dict[str, Dict[str, Any]] = {}
    if OVERRIDES_PATH.exists():
        try:
            all_overrides = json.loads(OVERRIDES_PATH.read_text(encoding="utf-8"))
            overrides = all_overrides.get(dept_key, {}) or {}
        except Exception:
            overrides = {}

    # Index portal people by normalized name and by acronyms
    by_norm_name: Dict[str, List[Dict[str, str]]] = {}
    by_primary_acr: Dict[str, List[Dict[str, str]]] = {}
    by_secondary_acr: Dict[str, List[Dict[str, str]]] = {}

    for person in portal_people:
        norm = normalize_name(person["name"])
        by_norm_name.setdefault(norm, []).append(person)
        prim, sec = generate_acronyms(person["name"])
        for a in prim:
            by_primary_acr.setdefault(a, []).append(person)
        for a in sec:
            by_secondary_acr.setdefault(a, []).append(person)

    enriched: Dict[str, Dict[str, Any]] = {}
    matched_count = 0
    ambiguous_initials: List[str] = []

    for init in sorted(routine_initials):
        init_upper = init.upper()
        entry: Dict[str, Any] = {
            "initials": init,
            "department": dept_name,
        }

        # Tier 1: Manual verified override (enriched with portal photo/profile if missing)
        override = overrides.get(init) or overrides.get(init_upper)
        if override:
            entry.update(override)
            entry["initials"] = init
            if entry.get("name"):
                norm = normalize_name(entry["name"])
                portal_matches = by_norm_name.get(norm, [])
                if len(portal_matches) == 1:
                    p = portal_matches[0]
                    entry.setdefault("designation", p.get("designation", ""))
                    if p.get("photoUrl") and not entry.get("photoUrl"):
                        entry["photoUrl"] = p["photoUrl"]
                    if p.get("profileUrl") and not entry.get("profileUrl"):
                        entry["profileUrl"] = p["profileUrl"]
            enriched[init_upper] = entry
            matched_count += 1
            continue

        # Tier 2: Official PDF teacher directory (EEE)
        pdf_info = pdf_teachers.get(init_upper) or pdf_teachers.get(init)
        if pdf_info:
            entry["name"] = pdf_info.get("name", "")
            if pdf_info.get("email"):
                entry["email"] = pdf_info["email"].lower()
            # Cross-link with DIU portal by normalized full name for photo, designation & profileUrl
            norm = normalize_name(entry["name"])
            portal_matches = by_norm_name.get(norm, [])
            if len(portal_matches) == 1:
                p = portal_matches[0]
                if p.get("designation"):
                    entry["designation"] = p["designation"]
                if p.get("photoUrl"):
                    entry["photoUrl"] = p["photoUrl"]
                if p.get("profileUrl"):
                    entry["profileUrl"] = p["profileUrl"]
            enriched[init_upper] = entry
            matched_count += 1
            continue

        # Tier 3: Strict unambiguous acronym match (CSE)
        prim_matches = by_primary_acr.get(init_upper, [])
        sec_matches = by_secondary_acr.get(init_upper, [])

        chosen: Optional[Dict[str, str]] = None
        if len(prim_matches) == 1:
            chosen = prim_matches[0]
        elif len(prim_matches) == 0 and len(sec_matches) == 1:
            chosen = sec_matches[0]
        elif len(prim_matches) > 1 or len(sec_matches) > 1:
            ambiguous_initials.append(init)

        if chosen:
            entry["name"] = chosen["name"]
            if chosen.get("designation"):
                entry["designation"] = chosen["designation"]
            if chosen.get("photoUrl"):
                entry["photoUrl"] = chosen["photoUrl"]
            if chosen.get("profileUrl"):
                entry["profileUrl"] = chosen["profileUrl"]
            enriched[init_upper] = entry
            matched_count += 1

    # Optionally fetch official DIU emails concurrently for matched profiles missing email
    if fetch_emails:
        to_fetch = [
            (k, v["profileUrl"])
            for k, v in enriched.items()
            if v.get("profileUrl") and not v.get("email")
        ]
        if to_fetch:
            print(f"[{dept_code}] Fetching official DIU emails for {len(to_fetch)} matched profiles...")
            with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
                future_map = {
                    pool.submit(fetch_profile_email, url): key
                    for key, url in to_fetch
                }
                for future in concurrent.futures.as_completed(future_map):
                    key = future_map[future]
                    email = future.result()
                    if email:
                        enriched[key]["email"] = email

    payload = {
        "schema_version": "1.0",
        "department": dept_code,
        "department_name": dept_name,
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "total_routine_initials": len(routine_initials),
        "matched_profiles": matched_count,
        "teachers": dict(sorted(enriched.items())),
    }

    out_path = DEPARTMENTS_DATA_DIR / dept_key / "teachers.json"
    out_path.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    print(
        f"[{dept_code}] Published {matched_count}/{len(routine_initials)} matched teacher profiles "
        f"(skipped {len(ambiguous_initials)} ambiguous collisions) -> {out_path}"
    )
    return payload


def main():
    parser = argparse.ArgumentParser(description="DIU Official Faculty Profile Enricher")
    parser.add_argument("--dept", type=str, default="all", help="cse, eee, or all (default: all)")
    parser.add_argument("--no-emails", action="store_true", help="Skip fetching profile pages for emails")
    args = parser.parse_args()

    target = args.dept.strip().lower()
    depts = list(DEPARTMENTS.keys()) if target == "all" else [target]
    for d in depts:
        enrich_department_teachers(d, fetch_emails=not args.no_emails)


if __name__ == "__main__":
    main()

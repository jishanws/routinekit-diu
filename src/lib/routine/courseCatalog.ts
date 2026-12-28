/**
 * DIU Unified Course Catalog (CSE + EEE).
 * Backed by src/data/course-catalog.json — shared single source of truth
 * with scraper/course_catalog.py so scraper and UI titles never disagree.
 */
import courseCatalogData from "@/data/course-catalog.json";

export const DIU_COURSE_TITLES: Record<string, string> = courseCatalogData;

/**
 * Returns canonical course title for a course code:
 * - CSE: "CSE 316" / "CSE-316" / "CSE316" -> "Artificial Intelligence"
 * - EEE: "0713-325" -> "Measurement and Instrumentation"
 * Returns empty string if not found.
 */
export function getCourseTitle(courseCode: string): string {
  if (!courseCode) return "";
  const raw = courseCode.trim().toUpperCase();

  // Preserve hyphen for BNQF numeric codes (e.g. "0713-325")
  if (/^\d{4}\s*-\s*\d{3,4}$/.test(raw)) {
    const norm = raw.replace(/\s+/g, "");
    return DIU_COURSE_TITLES[norm] || "";
  }

  const normalized = raw.replace(/[\s-]+/g, "");
  return DIU_COURSE_TITLES[normalized] || "";
}

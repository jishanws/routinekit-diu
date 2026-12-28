import { PublishedRoutine, PublishedTeachersDirectory, RoutineStatusInfo } from "@/types/routine";
import { DepartmentCode, getDepartmentMeta, normalizeDepartmentCode } from "@/lib/routine/departments";

const LEGACY_CACHED_ROUTINE_KEY = "routinekit_cached_routine";
const LEGACY_CACHED_STATUS_KEY = "routinekit_cached_status";

const inMemoryRoutines = new Map<DepartmentCode, PublishedRoutine>();
const inMemoryStatuses = new Map<DepartmentCode, RoutineStatusInfo>();
const inMemoryTeachers = new Map<DepartmentCode, PublishedTeachersDirectory>();

function getRoutineStorageKey(dept: DepartmentCode): string {
  return dept === "CSE" ? LEGACY_CACHED_ROUTINE_KEY : `routinekit_cached_routine_${dept.toLowerCase()}`;
}

function getStatusStorageKey(dept: DepartmentCode): string {
  return dept === "CSE" ? LEGACY_CACHED_STATUS_KEY : `routinekit_cached_status_${dept.toLowerCase()}`;
}

/**
 * Synchronously retrieves cached routine from memory or localStorage for a department.
 * Enables 0ms instantaneous first paint on repeat visits and full offline capability.
 */
export function getCachedRoutine(department?: string): PublishedRoutine | null {
  const dept = normalizeDepartmentCode(department);
  const mem = inMemoryRoutines.get(dept);
  if (mem) return mem;
  if (typeof window === "undefined") return null;

  try {
    const raw = localStorage.getItem(getRoutineStorageKey(dept));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PublishedRoutine;
    if (parsed && Array.isArray(parsed.classes) && parsed.classes.length > 0) {
      inMemoryRoutines.set(dept, parsed);
      return parsed;
    }
  } catch (err) {
    console.warn(`Failed to read cached ${dept} routine from localStorage:`, err);
  }
  return null;
}

/**
 * Persists department routine in memory, localStorage, and Cache API for offline usage.
 */
export function setCachedRoutine(data: PublishedRoutine, department?: string): void {
  if (!data || !Array.isArray(data.classes)) return;
  const dept = normalizeDepartmentCode(department || data.department);
  const meta = getDepartmentMeta(dept);

  const prev = inMemoryRoutines.get(dept);
  const isSameVersion =
    prev &&
    prev.routine_version === data.routine_version &&
    prev.classes.length === data.classes.length;
  inMemoryRoutines.set(dept, data);

  if (isSameVersion) {
    return;
  }

  if (typeof window !== "undefined") {
    const storageKey = getRoutineStorageKey(dept);
    const persistToStorage = () => {
      try {
        localStorage.setItem(storageKey, JSON.stringify(data));
      } catch (err) {
        console.warn(`Failed to save ${dept} routine to localStorage:`, err);
      }
    };

    if ("requestIdleCallback" in window) {
      (window as unknown as { requestIdleCallback: (cb: () => void) => void }).requestIdleCallback(persistToStorage);
    } else {
      setTimeout(persistToStorage, 100);
    }

    if ("caches" in window) {
      caches
        .open("routinekit-data-v2")
        .then((cache) => {
          cache
            .put(
              meta.routineUrl,
              new Response(JSON.stringify(data), {
                headers: {
                  "Content-Type": "application/json",
                  "Cache-Control": "public, max-age=300",
                },
              })
            )
            .catch(() => {});
        })
        .catch(() => {});
    }
  }
}

/**
 * Fetches published routine for the specified department with automatic offline fallback.
 */
export async function fetchPublishedRoutine(department?: string): Promise<PublishedRoutine> {
  const dept = normalizeDepartmentCode(department);
  const meta = getDepartmentMeta(dept);

  try {
    let res = await fetch(meta.routineUrl, { cache: "default" });
    // Backward-compatible fallback to legacy CSE root path
    if (!res.ok && dept === "CSE") {
      res = await fetch("/data/routine-latest.json", { cache: "default" });
    }
    if (!res.ok) {
      throw new Error(`Failed to load ${dept} routine data: HTTP ${res.status}`);
    }

    const data: PublishedRoutine = await res.json();
    setCachedRoutine(data, dept);
    return data;
  } catch (netErr) {
    const fallback = getCachedRoutine(dept);
    if (fallback) {
      return fallback;
    }
    if (typeof window !== "undefined" && "caches" in window) {
      try {
        const cacheMatch =
          (await caches.match(meta.routineUrl)) ||
          (dept === "CSE" ? await caches.match("/data/routine-latest.json") : undefined);
        if (cacheMatch) {
          const cachedJson: PublishedRoutine = await cacheMatch.json();
          if (cachedJson && Array.isArray(cachedJson.classes) && cachedJson.classes.length > 0) {
            inMemoryRoutines.set(dept, cachedJson);
            return cachedJson;
          }
        }
      } catch {
        // Ignore cache match error and proceed to throw original netErr
      }
    }
    throw netErr;
  }
}

/**
 * Synchronously retrieves cached status info for a department.
 */
export function getCachedStatus(department?: string): RoutineStatusInfo | null {
  const dept = normalizeDepartmentCode(department);
  const mem = inMemoryStatuses.get(dept);
  if (mem) return mem;
  if (typeof window === "undefined") return null;

  try {
    const raw = localStorage.getItem(getStatusStorageKey(dept));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RoutineStatusInfo;
    if (parsed && parsed.current_version) {
      inMemoryStatuses.set(dept, parsed);
      return parsed;
    }
  } catch {}
  return null;
}

export async function fetchRoutineStatus(department?: string): Promise<RoutineStatusInfo> {
  const dept = normalizeDepartmentCode(department);
  const meta = getDepartmentMeta(dept);

  try {
    let res = await fetch(meta.statusUrl, { cache: "no-store" });
    if (!res.ok && dept === "CSE") {
      res = await fetch("/data/status.json", { cache: "no-store" });
    }
    if (!res.ok) {
      throw new Error(`Failed to load ${dept} status info: HTTP ${res.status}`);
    }
    const data: RoutineStatusInfo = await res.json();
    inMemoryStatuses.set(dept, data);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(getStatusStorageKey(dept), JSON.stringify(data));
      } catch {}
    }
    return data;
  } catch (err) {
    const cached = getCachedStatus(dept);
    if (cached) return cached;
    throw err;
  }
}

function getTeachersStorageKey(dept: DepartmentCode): string {
  return `routinekit_cached_teachers_${dept.toLowerCase()}`;
}

export function getCachedTeachers(department?: string): PublishedTeachersDirectory | null {
  const dept = normalizeDepartmentCode(department);
  const mem = inMemoryTeachers.get(dept);
  if (mem) return mem;
  if (typeof window === "undefined") return null;

  try {
    const raw = localStorage.getItem(getTeachersStorageKey(dept));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PublishedTeachersDirectory;
    if (parsed && parsed.teachers) {
      inMemoryTeachers.set(dept, parsed);
      return parsed;
    }
  } catch {}
  return null;
}

export async function fetchDepartmentTeachers(
  department?: string
): Promise<PublishedTeachersDirectory | null> {
  const dept = normalizeDepartmentCode(department);
  const meta = getDepartmentMeta(dept);

  try {
    const res = await fetch(meta.teachersUrl, { cache: "default" });
    if (!res.ok) return getCachedTeachers(dept);
    const data: PublishedTeachersDirectory = await res.json();
    inMemoryTeachers.set(dept, data);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(getTeachersStorageKey(dept), JSON.stringify(data));
      } catch {}
    }
    return data;
  } catch {
    return getCachedTeachers(dept);
  }
}

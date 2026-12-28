import {
  ClassType,
  DayOfWeek,
  PublishedRoutine,
  TeacherProfileRecord,
} from "@/types/routine";
import {
  ALL_DAYS,
  formatTimeSlot12,
  getDayOfWeekFromDate,
  getDhakaNow,
  timeToMinutes,
} from "@/lib/routine/calendarLayout";
import { getCourseTitle } from "@/lib/routine/courseCatalog";
import { formatBatchSectionBadge, formatCourseCode } from "@/lib/routine/schedule";

export interface TeacherClassSession {
  id: string;
  day: DayOfWeek;
  startTime: string;
  endTime: string;
  room: string;
  courseCode: string;
  courseTitle: string;
  classType: ClassType;
  /** Deduplicated section badges when multiple cohorts share the exact same class meeting. */
  sections: string[];
}

export type TeacherLiveStatusKind = "in-class" | "upcoming" | "free";

export interface TeacherRecord {
  initials: string;
  displayName: string;
  hasFullName: boolean;
  avatarInitials: string;
  designation?: string;
  department: string;
  email?: string;
  officeRoom?: string;
  photoUrl?: string;
  profileUrl?: string;
  courses: { code: string; title: string }[];
  weeklyClasses: TeacherClassSession[];
  classesByDay: Record<DayOfWeek, TeacherClassSession[]>;
  liveStatus: {
    kind: TeacherLiveStatusKind;
    currentSession: TeacherClassSession | null;
    nextSession: TeacherClassSession | null;
    label: string;
  };
  searchText: string;
}

function createEmptyDayMap(): Record<DayOfWeek, TeacherClassSession[]> {
  return {
    Saturday: [],
    Sunday: [],
    Monday: [],
    Tuesday: [],
    Wednesday: [],
    Thursday: [],
    Friday: [],
  };
}

/**
 * Splits multi-instructor strings (e.g. "KMA, NSH", "ABC / DEF") into individual tokens.
 */
export function splitInstructorTokens(rawInstructor?: string): string[] {
  if (!rawInstructor) return [];
  return rawInstructor
    .split(/[,/&+]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && s !== "-" && s.toUpperCase() !== "TBA");
}

function deriveAvatarMonogram(initials: string, fullName?: string): string {
  if (fullName) {
    const cleaned = fullName
      .replace(/^(?:(?:professor|prof\.?|dr\.?|mr\.?|ms\.?|mrs\.?|engr\.?)\s+)+/i, "")
      .trim();
    const parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase();
    }
  }
  const letters = initials.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  return letters.slice(0, 2) || "?";
}

/**
 * Builds the complete, enriched teacher directory from a PublishedRoutine
 * and optional official DIU faculty profile records.
 * Deduplicates co-taught sections sharing the same day/time/room/course.
 */
export function buildTeacherDirectory(
  routine: PublishedRoutine,
  profiles?: Record<string, TeacherProfileRecord> | null,
  nowOverride?: Date
): TeacherRecord[] {
  const deptName = routine.department_name || routine.department || "DIU";
  const pdfTeachers = routine.teachers || {};

  // 1. Collect raw classes grouped by uppercase instructor initial
  const byInitial = new Map<
    string,
    {
      canonicalInitials: string;
      sessionMap: Map<string, TeacherClassSession>;
      courseMap: Map<string, string>;
    }
  >();

  for (const cls of routine.classes) {
    const tokens = splitInstructorTokens(cls.instructor);
    if (tokens.length === 0) continue;

    const cleanCode = formatCourseCode(cls.courseCode);
    const title = (cls.courseTitle || "").trim() || getCourseTitle(cls.courseCode) || cleanCode;
    const sectionBadge = formatBatchSectionBadge(cls);

    for (const token of tokens) {
      const key = token.toUpperCase();
      let bucket = byInitial.get(key);
      if (!bucket) {
        bucket = {
          canonicalInitials: token,
          sessionMap: new Map(),
          courseMap: new Map(),
        };
        byInitial.set(key, bucket);
      }

      if (!bucket.courseMap.has(cleanCode)) {
        bucket.courseMap.set(cleanCode, title);
      }

      // Collapse co-taught sections sharing the same day, time, room, and course
      const dedupKey = `${cls.day}|${cls.startTime}|${cls.endTime}|${cls.room}|${cleanCode}`;
      const existing = bucket.sessionMap.get(dedupKey);
      if (existing) {
        if (sectionBadge && !existing.sections.includes(sectionBadge)) {
          existing.sections.push(sectionBadge);
          existing.sections.sort();
        }
      } else {
        bucket.sessionMap.set(dedupKey, {
          id: `${key}_${cls.id}`,
          day: cls.day,
          startTime: cls.startTime,
          endTime: cls.endTime,
          room: cls.room || "TBA",
          courseCode: cleanCode,
          courseTitle: title,
          classType: cls.classType,
          sections: sectionBadge ? [sectionBadge] : [],
        });
      }
    }
  }

  // Evaluate Dhaka current time once for live teacher status
  const now = nowOverride || getDhakaNow();
  const todayDay = getDayOfWeekFromDate(now);
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const records: TeacherRecord[] = [];

  for (const [key, bucket] of byInitial.entries()) {
    const profile = profiles?.[key] || profiles?.[bucket.canonicalInitials];
    const pdfFallback = pdfTeachers[key] || pdfTeachers[bucket.canonicalInitials];

    const fullName = (profile?.name || pdfFallback?.name || "").trim();
    const hasFullName = Boolean(fullName);
    const displayName = hasFullName ? fullName : bucket.canonicalInitials;
    const email = profile?.email || pdfFallback?.email;

    const weeklyClasses = Array.from(bucket.sessionMap.values()).sort((a, b) => {
      const dayDiff = ALL_DAYS.indexOf(a.day) - ALL_DAYS.indexOf(b.day);
      if (dayDiff !== 0) return dayDiff;
      return timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
    });

    const classesByDay = createEmptyDayMap();
    for (const session of weeklyClasses) {
      classesByDay[session.day].push(session);
    }

    const courses = Array.from(bucket.courseMap.entries())
      .map(([code, title]) => ({ code, title }))
      .sort((a, b) => a.code.localeCompare(b.code));

    // Compute live Dhaka status for today
    const todaySessions = classesByDay[todayDay] || [];
    let currentSession: TeacherClassSession | null = null;
    let nextSession: TeacherClassSession | null = null;

    for (const s of todaySessions) {
      const startMin = timeToMinutes(s.startTime);
      const endMin = timeToMinutes(s.endTime);
      if (currentMinutes >= startMin && currentMinutes < endMin) {
        currentSession = s;
        break;
      }
      if (!nextSession && startMin > currentMinutes) {
        nextSession = s;
      }
    }

    let kind: TeacherLiveStatusKind = "free";
    let label =
      todaySessions.length === 0 ? "No classes today" : "Done for today";

    if (currentSession) {
      kind = "in-class";
      label = `In ${currentSession.room} · until ${formatTimeSlot12(currentSession.endTime)}`;
    } else if (nextSession) {
      kind = "upcoming";
      label = `Next ${formatTimeSlot12(nextSession.startTime)} · ${nextSession.room}`;
    }

    const courseSearchTokens = courses
      .map((c) => `${c.code} ${c.title}`)
      .join(" ");

    records.push({
      initials: bucket.canonicalInitials,
      displayName,
      hasFullName,
      avatarInitials: deriveAvatarMonogram(bucket.canonicalInitials, fullName),
      designation: profile?.designation,
      department: profile?.department || deptName,
      email,
      officeRoom: profile?.officeRoom,
      photoUrl: profile?.photoUrl,
      profileUrl: profile?.profileUrl,
      courses,
      weeklyClasses,
      classesByDay,
      liveStatus: {
        kind,
        currentSession,
        nextSession,
        label,
      },
      searchText: `${bucket.canonicalInitials} ${displayName} ${profile?.designation || ""} ${email || ""} ${courseSearchTokens}`.toLowerCase(),
    });
  }

  // Sort: enriched full-name profiles first (A–Z), then initials-only entries (A–Z)
  records.sort((a, b) => {
    if (a.hasFullName !== b.hasFullName) return a.hasFullName ? -1 : 1;
    return a.displayName.localeCompare(b.displayName, undefined, { sensitivity: "base" });
  });

  return records;
}

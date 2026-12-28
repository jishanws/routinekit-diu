import { DayOfWeek, PublishedRoutine, RoutineClass } from "@/types/routine";
import { ALL_DAYS, timeToMinutes } from "@/lib/routine/calendarLayout";
import { getCourseTitle } from "@/lib/routine/courseCatalog";
import {
  formatBatchSectionBadge,
  formatCourseCode,
  isDepartmentalRetake,
} from "@/lib/routine/schedule";

export interface CourseOfferingGroup {
  key: string;
  badge: string;
  batch: string;
  section: string;
  isRetake: boolean;
  teachers: string[];
  meetings: RoutineClass[];
}

export interface CourseDirectoryItem {
  code: string;
  displayCode: string;
  title: string;
  hasSeparateTitle: boolean;
  isLab: boolean;
  hasRetake: boolean;
  totalClasses: number;
  sectionCount: number;
  teachers: string[];
  offerings: CourseOfferingGroup[];
  searchText: string;
}

/**
 * Builds the department-wide Courses & Section Offerings directory from a PublishedRoutine.
 */
export function buildCourseDirectory(routine: PublishedRoutine): CourseDirectoryItem[] {
  const byCourse = new Map<
    string,
    {
      displayCode: string;
      title: string;
      classes: RoutineClass[];
    }
  >();

  for (const cls of routine.classes) {
    const code = formatCourseCode(cls.courseCode);
    if (!code) continue;

    let bucket = byCourse.get(code);
    if (!bucket) {
      const resolvedTitle =
        (cls.courseTitle || "").trim() || getCourseTitle(cls.courseCode) || cls.courseCode;
      bucket = {
        displayCode: cls.courseCode.trim(),
        title: resolvedTitle,
        classes: [],
      };
      byCourse.set(code, bucket);
    }
    bucket.classes.push(cls);
  }

  const items: CourseDirectoryItem[] = [];

  for (const [code, bucket] of byCourse.entries()) {
    const offeringMap = new Map<string, CourseOfferingGroup>();
    const allTeachers = new Set<string>();
    let labCount = 0;
    let hasRetake = false;

    for (const cls of bucket.classes) {
      if (cls.classType === "lab") labCount++;
      const retake = isDepartmentalRetake(cls);
      if (retake) hasRetake = true;

      const badge = formatBatchSectionBadge({ ...cls, isRetake: retake });
      const key = `${cls.batch}:::${badge}`;

      let group = offeringMap.get(key);
      if (!group) {
        group = {
          key,
          badge,
          batch: cls.batch,
          section: cls.section,
          isRetake: retake,
          teachers: [],
          meetings: [],
        };
        offeringMap.set(key, group);
      }

      group.meetings.push(cls);

      if (cls.instructor && cls.instructor !== "-" && cls.instructor.toUpperCase() !== "TBA") {
        allTeachers.add(cls.instructor.trim());
        if (!group.teachers.includes(cls.instructor.trim())) {
          group.teachers.push(cls.instructor.trim());
        }
      }
    }

    const offerings = Array.from(offeringMap.values()).map((g) => ({
      ...g,
      meetings: [...g.meetings].sort((a, b) => {
        const dA = ALL_DAYS.indexOf(a.day as DayOfWeek);
        const dB = ALL_DAYS.indexOf(b.day as DayOfWeek);
        if (dA !== dB) return dA - dB;
        return timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
      }),
    }));

    offerings.sort((a, b) => {
      if (a.isRetake !== b.isRetake) return a.isRetake ? 1 : -1;
      return a.badge.localeCompare(b.badge, undefined, { numeric: true, sensitivity: "base" });
    });

    const teachersList = Array.from(allTeachers).sort();
    const hasSeparateTitle =
      bucket.title.replace(/\s+/g, "").toUpperCase() !== code;

    items.push({
      code,
      displayCode: bucket.displayCode,
      title: bucket.title,
      hasSeparateTitle,
      isLab: labCount > 0 && labCount >= bucket.classes.length / 2,
      hasRetake,
      totalClasses: bucket.classes.length,
      sectionCount: offerings.length,
      teachers: teachersList,
      offerings,
      searchText: `${code} ${bucket.displayCode} ${bucket.title} ${teachersList.join(" ")} ${offerings.map((o) => o.badge).join(" ")}`.toLowerCase(),
    });
  }

  items.sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
  return items;
}

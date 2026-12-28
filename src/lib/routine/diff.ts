import { ScheduleItem } from "@/types/routine";
import { formatTimeSlot12 } from "@/lib/routine/calendarLayout";
import { formatCourseCode } from "@/lib/routine/schedule";

export type ScheduleChangeKind =
  | "room-changed"
  | "time-changed"
  | "teacher-changed"
  | "added"
  | "removed";

export interface ScheduleChangeItem {
  id: string;
  kind: ScheduleChangeKind;
  courseCode: string;
  summary: string;
  detail: string;
}

export interface ScheduleDiffResult {
  changes: ScheduleChangeItem[];
  unchangedCount: number;
}

function norm(s?: string): string {
  return (s || "").trim().toUpperCase();
}

function meetingSignature(item: ScheduleItem): string {
  return `${formatCourseCode(item.courseCode)}|${norm(item.batch)}|${norm(item.section)}|${norm(item.subsection)}|${item.classType}`;
}

function exactKey(item: ScheduleItem): string {
  return `${meetingSignature(item)}|${item.day}|${item.startTime}|${item.endTime}|${norm(item.room)}|${norm(item.instructor)}`;
}

/**
 * Compares a student's previous derived schedule against a newly published
 * routine's derived schedule, producing concise human-readable diffs for
 * room swaps, time/day shifts, teacher changes, and added/removed sessions.
 */
export function diffPersonalSchedules(
  previousItems: ScheduleItem[],
  currentItems: ScheduleItem[]
): ScheduleDiffResult {
  // Ignore student-customized items when comparing official routine updates
  const prevOfficial = previousItems.filter((i) => !i.isCustom);
  const currOfficial = currentItems.filter((i) => !i.isCustom);

  const prevExact = new Map<string, ScheduleItem>();
  const currExact = new Map<string, ScheduleItem>();

  for (const item of prevOfficial) prevExact.set(exactKey(item), item);
  for (const item of currOfficial) currExact.set(exactKey(item), item);

  let unchangedCount = 0;
  const unmatchedPrev: ScheduleItem[] = [];
  const unmatchedCurr: ScheduleItem[] = [];

  for (const [k, item] of prevExact.entries()) {
    if (currExact.has(k)) unchangedCount++;
    else unmatchedPrev.push(item);
  }
  for (const [k, item] of currExact.entries()) {
    if (!prevExact.has(k)) unmatchedCurr.push(item);
  }

  const changes: ScheduleChangeItem[] = [];
  const usedCurr = new Set<number>();

  // Pair changed sessions belonging to the same course + cohort + classType
  for (const prev of unmatchedPrev) {
    const sig = meetingSignature(prev);

    // 1. Prefer exact same day + startTime (room or teacher swap)
    let matchIdx = unmatchedCurr.findIndex(
      (c, idx) =>
        !usedCurr.has(idx) &&
        meetingSignature(c) === sig &&
        c.day === prev.day &&
        c.startTime === prev.startTime
    );

    // 2. Otherwise pair by same course + cohort + classType (day/time moved)
    if (matchIdx === -1) {
      matchIdx = unmatchedCurr.findIndex(
        (c, idx) => !usedCurr.has(idx) && meetingSignature(c) === sig
      );
    }

    const code = formatCourseCode(prev.courseCode);

    if (matchIdx !== -1) {
      usedCurr.add(matchIdx);
      const curr = unmatchedCurr[matchIdx];
      const dayTimeChanged =
        prev.day !== curr.day ||
        prev.startTime !== curr.startTime ||
        prev.endTime !== curr.endTime;
      const roomChanged = norm(prev.room) !== norm(curr.room);
      const teacherChanged = norm(prev.instructor) !== norm(curr.instructor);

      if (dayTimeChanged) {
        changes.push({
          id: `time_${prev.id}_${curr.id}`,
          kind: "time-changed",
          courseCode: code,
          summary: `${code} time moved`,
          detail: `${prev.day.slice(0, 3)} ${formatTimeSlot12(prev.startTime)} → ${curr.day.slice(0, 3)} ${formatTimeSlot12(curr.startTime)}${roomChanged ? ` (${curr.room})` : ""}`,
        });
      } else if (roomChanged) {
        changes.push({
          id: `room_${prev.id}_${curr.id}`,
          kind: "room-changed",
          courseCode: code,
          summary: `${code} room changed`,
          detail: `${prev.day.slice(0, 3)} ${formatTimeSlot12(prev.startTime)}: ${prev.room} → ${curr.room}`,
        });
      } else if (teacherChanged) {
        changes.push({
          id: `teacher_${prev.id}_${curr.id}`,
          kind: "teacher-changed",
          courseCode: code,
          summary: `${code} teacher updated`,
          detail: `${prev.day.slice(0, 3)} ${formatTimeSlot12(prev.startTime)}: ${prev.instructor} → ${curr.instructor}`,
        });
      }
    } else {
      changes.push({
        id: `rem_${prev.id}`,
        kind: "removed",
        courseCode: code,
        summary: `${code} session removed`,
        detail: `${prev.day.slice(0, 3)} ${formatTimeSlot12(prev.startTime)} · ${prev.room}`,
      });
    }
  }

  for (let i = 0; i < unmatchedCurr.length; i++) {
    if (usedCurr.has(i)) continue;
    const curr = unmatchedCurr[i];
    const code = formatCourseCode(curr.courseCode);
    changes.push({
      id: `add_${curr.id}`,
      kind: "added",
      courseCode: code,
      summary: `${code} session added`,
      detail: `${curr.day.slice(0, 3)} ${formatTimeSlot12(curr.startTime)} · ${curr.room}`,
    });
  }

  return { changes, unchangedCount };
}

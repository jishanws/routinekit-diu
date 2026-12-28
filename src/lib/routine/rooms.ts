import { DayOfWeek, PublishedRoutine, RoutineClass } from "@/types/routine";
import { timesOverlap } from "@/lib/routine/schedule";
import {
  ACADEMIC_DAYS,
  formatTimeSlot12,
  getDayOfWeekFromDate,
  getDhakaNow,
  timeToMinutes,
} from "@/lib/routine/calendarLayout";
import {
  CSE_TIME_SLOTS,
  DepartmentTimeSlot,
  getDepartmentMeta,
} from "@/lib/routine/departments";

export type RoomTimeSlot = DepartmentTimeSlot;

/**
 * Standard 90-minute DIU CSE class periods (08:30 – 17:30).
 * For multi-department usage, prefer getDepartmentMeta(dept).slots.
 */
export const ROOM_TIME_SLOTS: RoomTimeSlot[] = CSE_TIME_SLOTS;

export type RoomCategory = "classroom" | "lab";

export interface RoomInfo {
  room: string;
  buildingCode: string;
  buildingLabel: string;
  category: RoomCategory;
  totalWeeklyClasses: number;
  classesByDay: Record<DayOfWeek, RoutineClass[]>;
  searchText: string;
}

export interface RoomSlotStatus {
  room: RoomInfo;
  isFree: boolean;
  currentClass: RoutineClass | null;
  /** Next class on the same day after the inspected slot (or after currentClass). */
  nextClass: RoutineClass | null;
  /** When free: start time ("HH:MM") of the next class that day, or null if free for the rest of the day. */
  freeUntil: string | null;
  /** When free: continuous minutes available from the start of the selected slot. */
  freeMinutes: number;
  /** Human-readable summary like "Until 2:30 PM · 3h" or "Rest of day". */
  statusDetail: string;
}

export interface RoomTimelineEntry {
  id: string;
  type: "occupied" | "free";
  startTime: string;
  endTime: string;
  durationMinutes: number;
  cls?: RoutineClass;
}

export type SlotTimingState = "live" | "past" | "upcoming" | "other-day";

export interface DhakaSlotContext {
  todayDay: DayOfWeek;
  currentMinutes: number;
  activeSlotId: string | null;
  defaultDay: DayOfWeek;
  defaultSlotId: string;
  isAfterHoursToday: boolean;
}

const BUILDING_LABELS: Record<string, string> = {
  KT: "Knowledge Tower",
  EEE: "EEE Building",
  "CIVIL-A": "Civil-A",
  G1: "Green Garden 1",
  G2: "Green Garden 2",
  ANX1: "Annex 1",
  ANX2: "Annex 2",
  ANX: "Annex Building",
  DT: "Digital Tower",
  AB1: "Academic 1",
  AB2: "Academic 2",
  AB4: "Academic 4",
  SH: "SH",
};

/**
 * Resolves a building code & readable label from any DIU room string,
 * including prefixed lab rooms like "EMBED LAB-KT-301", "IOT LAB- KT-502",
 * "EEE-301", and "CIVIL-A (303) CHEMISTRY LAB".
 */
export function resolveRoomBuilding(roomName: string): {
  buildingCode: string;
  buildingLabel: string;
} {
  const clean = roomName.trim().toUpperCase();

  if (clean.startsWith("CIVIL-A")) {
    return { buildingCode: "CIVIL-A", buildingLabel: "Civil-A" };
  }

  // Check for standard leading prefix e.g. "KT-515", "EEE-301", "ANX1-201", "G1-020"
  const leadingMatch = clean.match(/^(KT|EEE|G1|G2|ANX1|ANX2|ANX|DT|AB1|AB2|AB4|SH)\s*-/);
  if (leadingMatch) {
    const code = leadingMatch[1];
    return {
      buildingCode: code,
      buildingLabel: BUILDING_LABELS[code] || code,
    };
  }

  // Check for embedded building token e.g. "EMBED LAB-KT-301", "IOT LAB- KT-502"
  const embeddedMatch = clean.match(/(?:^|[\s-])(KT|G1|G2|ANX1|ANX2|ANX|DT|AB1|AB2|AB4|SH)\s*-\s*\d+/);
  if (embeddedMatch) {
    const code = embeddedMatch[1];
    return {
      buildingCode: code,
      buildingLabel: BUILDING_LABELS[code] || code,
    };
  }

  const firstToken = clean.split(/[\s-]+/)[0] || "OTHER";
  return {
    buildingCode: firstToken,
    buildingLabel: BUILDING_LABELS[firstToken] || roomName.trim(),
  };
}

function createEmptyDayMap(): Record<DayOfWeek, RoutineClass[]> {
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
 * Formats a minute duration cleanly (e.g. 90 -> "1h 30m", 180 -> "3h").
 */
export function formatDurationCompact(minutes: number): string {
  if (minutes <= 0) return "";
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours > 0 && mins > 0) return `${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h`;
  return `${mins}m`;
}

/**
 * Builds the complete, deduplicated room directory from a PublishedRoutine.
 * Strictly derived from routine.classes — never invents rooms.
 */
export function buildRoomDirectory(routine: PublishedRoutine): RoomInfo[] {
  const map = new Map<string, RoutineClass[]>();

  for (const cls of routine.classes) {
    const room = (cls.room || "").trim();
    if (!room || room.toUpperCase() === "TBA" || room.toUpperCase() === "ONLINE") continue;
    const list = map.get(room);
    if (list) {
      list.push(cls);
    } else {
      map.set(room, [cls]);
    }
  }

  const rooms: RoomInfo[] = [];

  for (const [room, classes] of map.entries()) {
    const classesByDay = createEmptyDayMap();
    let labCount = 0;

    for (const cls of classes) {
      if (classesByDay[cls.day]) {
        classesByDay[cls.day].push(cls);
      }
      if (cls.classType === "lab") {
        labCount++;
      }
    }

    // Sort each day's classes chronologically
    for (const day of Object.keys(classesByDay) as DayOfWeek[]) {
      classesByDay[day].sort(
        (a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime)
      );
    }

    const { buildingCode, buildingLabel } = resolveRoomBuilding(room);
    const isLabByName = /\bLAB\b/i.test(room);
    const category: RoomCategory =
      isLabByName || (classes.length > 0 && labCount >= classes.length / 2)
        ? "lab"
        : "classroom";

    rooms.push({
      room,
      buildingCode,
      buildingLabel,
      category,
      totalWeeklyClasses: classes.length,
      classesByDay,
      searchText: `${room} ${buildingCode} ${buildingLabel} ${category}`.toLowerCase(),
    });
  }

  // Natural alphanumeric sort (e.g. KT-201 before KT-515 before KT-810)
  rooms.sort((a, b) =>
    a.room.localeCompare(b.room, undefined, { numeric: true, sensitivity: "base" })
  );

  return rooms;
}

/**
 * Computes available building filter options with room counts from the directory.
 */
export function getBuildingFilters(
  rooms: RoomInfo[]
): { code: string; label: string; count: number }[] {
  const counts = new Map<string, { label: string; count: number }>();

  for (const r of rooms) {
    const existing = counts.get(r.buildingCode);
    if (existing) {
      existing.count++;
    } else {
      counts.set(r.buildingCode, { label: r.buildingLabel, count: 1 });
    }
  }

  return Array.from(counts.entries())
    .map(([code, meta]) => ({ code, label: meta.label, count: meta.count }))
    .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code));
}

/**
 * Evaluates a single room's availability for a given day and time slot.
 */
export function getRoomAvailabilityForSlot(
  room: RoomInfo,
  day: DayOfWeek,
  slot: RoomTimeSlot,
  dayEndTime: string = "17:30"
): RoomSlotStatus {
  const dayClasses = room.classesByDay[day] || [];
  const slotStartMin = timeToMinutes(slot.startTime);
  const slotDurationMin = Math.max(60, timeToMinutes(slot.endTime) - slotStartMin);
  const dayEndMin = timeToMinutes(dayEndTime);

  const overlapping = dayClasses.find((cls) =>
    timesOverlap(slot.startTime, slot.endTime, cls.startTime, cls.endTime)
  );

  if (overlapping) {
    const overlapEndMin = timeToMinutes(overlapping.endTime);
    const nextClass =
      dayClasses.find((cls) => timeToMinutes(cls.startTime) >= overlapEndMin) || null;

    return {
      room,
      isFree: false,
      currentClass: overlapping,
      nextClass,
      freeUntil: null,
      freeMinutes: 0,
      statusDetail: `Until ${formatTimeSlot12(overlapping.endTime)}`,
    };
  }

  // Room is free during this slot — find when the next class starts on this day
  const nextClass =
    dayClasses.find((cls) => timeToMinutes(cls.startTime) >= timeToMinutes(slot.endTime)) ||
    null;

  if (nextClass) {
    const nextStartMin = timeToMinutes(nextClass.startTime);
    const freeMinutes = Math.max(slotDurationMin, nextStartMin - slotStartMin);
    const dur = formatDurationCompact(freeMinutes);
    return {
      room,
      isFree: true,
      currentClass: null,
      nextClass,
      freeUntil: nextClass.startTime,
      freeMinutes,
      statusDetail: `Until ${formatTimeSlot12(nextClass.startTime)} · ${dur}`,
    };
  }

  const freeMinutes = Math.max(slotDurationMin, dayEndMin - slotStartMin);
  return {
    room,
    isFree: true,
    currentClass: null,
    nextClass: null,
    freeUntil: null,
    freeMinutes,
    statusDetail: "Free rest of day",
  };
}

/**
 * Builds a clean, chronological full-day timeline for a single room (08:30 – 17:30),
 * merging consecutive free periods so students can spot long study windows immediately.
 */
export function getRoomDayTimeline(
  room: RoomInfo,
  day: DayOfWeek,
  dayStartTime: string = "08:30",
  dayEndTime: string = "17:30"
): RoomTimelineEntry[] {
  const dayClasses = room.classesByDay[day] || [];
  const dayStartMin = timeToMinutes(dayStartTime);
  const dayEndMin = timeToMinutes(dayEndTime);

  const entries: RoomTimelineEntry[] = [];
  let cursor = dayStartMin;

  for (const cls of dayClasses) {
    const clsStart = timeToMinutes(cls.startTime);
    const clsEnd = timeToMinutes(cls.endTime);

    if (clsStart > cursor) {
      const freeStartStr = minutesToHHMM(cursor);
      const freeEndStr = cls.startTime;
      entries.push({
        id: `free-${freeStartStr}-${freeEndStr}`,
        type: "free",
        startTime: freeStartStr,
        endTime: freeEndStr,
        durationMinutes: clsStart - cursor,
      });
    }

    entries.push({
      id: cls.id,
      type: "occupied",
      startTime: cls.startTime,
      endTime: cls.endTime,
      durationMinutes: Math.max(0, clsEnd - clsStart),
      cls,
    });

    cursor = Math.max(cursor, clsEnd);
  }

  if (cursor < dayEndMin) {
    const freeStartStr = minutesToHHMM(cursor);
    entries.push({
      id: `free-${freeStartStr}-${dayEndTime}`,
      type: "free",
      startTime: freeStartStr,
      endTime: dayEndTime,
      durationMinutes: dayEndMin - cursor,
    });
  }

  return entries;
}

function minutesToHHMM(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
}

/**
 * Computes current Dhaka time context for smart default day & slot selection.
 * - During campus hours (Sat–Thu 08:30–17:30): selects Today + the live slot.
 * - Before 08:30 on Sat–Thu: selects Today + 08:30–10:00.
 * - After 17:30 on Sat–Wed: selects tomorrow + 08:30–10:00.
 * - After 17:30 on Thu or anytime Fri: selects Saturday + 08:30–10:00.
 */
export function getCurrentDhakaSlotContext(
  nowOverride?: Date,
  department?: string
): DhakaSlotContext {
  const meta = getDepartmentMeta(department);
  const slots = meta.slots;
  const academicDays = meta.academicDays.length > 0 ? meta.academicDays : ACADEMIC_DAYS;

  const now = nowOverride || getDhakaNow();
  const todayDay = getDayOfWeekFromDate(now);
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const isAcademicToday = academicDays.includes(todayDay);
  let activeSlotId: string | null = null;

  if (isAcademicToday) {
    for (const slot of slots) {
      const start = timeToMinutes(slot.startTime);
      const end = timeToMinutes(slot.endTime);
      if (currentMinutes >= start && currentMinutes < end) {
        activeSlotId = slot.id;
        break;
      }
    }
  }

  const dayEndMin = timeToMinutes(meta.dayEndTime);
  const isAfterHoursToday = isAcademicToday && currentMinutes >= dayEndMin;

  let defaultDay: DayOfWeek = academicDays[0];
  let defaultSlotId: string = slots[0].id;

  if (!isAcademicToday) {
    defaultDay = academicDays[0];
    defaultSlotId = slots[0].id;
  } else if (activeSlotId) {
    defaultDay = todayDay;
    defaultSlotId = activeSlotId;
  } else if (currentMinutes < timeToMinutes(slots[0].startTime)) {
    defaultDay = todayDay;
    defaultSlotId = slots[0].id;
  } else {
    // Either midday break (e.g. EEE 12:30-13:00) -> pick next upcoming slot today,
    // or after-hours -> pick next academic day first slot.
    const nextTodaySlot = slots.find((s) => timeToMinutes(s.startTime) > currentMinutes);
    if (nextTodaySlot) {
      defaultDay = todayDay;
      defaultSlotId = nextTodaySlot.id;
    } else {
      const idx = academicDays.indexOf(todayDay);
      defaultDay = academicDays[(idx + 1) % academicDays.length];
      defaultSlotId = slots[0].id;
    }
  }

  return {
    todayDay,
    currentMinutes,
    activeSlotId,
    defaultDay,
    defaultSlotId,
    isAfterHoursToday,
  };
}

/**
 * Classifies a selected day + slot relative to current Dhaka time.
 */
export function getSlotTimingState(
  selectedDay: DayOfWeek,
  slot: RoomTimeSlot,
  ctx: DhakaSlotContext
): SlotTimingState {
  if (selectedDay !== ctx.todayDay) return "other-day";
  const start = timeToMinutes(slot.startTime);
  const end = timeToMinutes(slot.endTime);
  if (ctx.currentMinutes >= start && ctx.currentMinutes < end) return "live";
  if (ctx.currentMinutes >= end) return "past";
  return "upcoming";
}

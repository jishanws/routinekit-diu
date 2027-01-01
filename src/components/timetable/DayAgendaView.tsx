"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ScheduleItem, DayOfWeek } from "@/types/routine";
import {
  AlertCircleIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
} from "@/components/ui/Icons";
import {
  timeToMinutes,
  formatMinutesToTime,
  formatMinutesToTime12,
  formatTimeSlot12,
  getDhakaNow,
  getSaturdayOfWeek,
  getWeekDays,
  formatAcademicWeekRange,
} from "@/lib/routine/calendarLayout";
import { formatBatchSectionBadge } from "@/lib/routine/schedule";
import { getCourseTitle } from "@/lib/routine/courseCatalog";
import { getCourseColor } from "@/lib/routine/colors";
import { TRANSITIONS } from "@/lib/ui/transitions";

const DAYS_ORDER: DayOfWeek[] = [
  "Saturday",
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
];

function getSessionDuration(startTime: string, endTime: string): string {
  const diff = timeToMinutes(endTime) - timeToMinutes(startTime);
  if (diff <= 0) return "";
  if (diff >= 60) {
    const hours = Math.floor(diff / 60);
    const mins = diff % 60;
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  }
  return `${diff}m`;
}

function formatMinutesDuration(minutes: number): string {
  if (minutes <= 0) return "";
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours > 0 && mins > 0) return `${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h`;
  return `${mins}m`;
}

export function parseBuildingCode(
  room?: string
): { building: string; roomNum: string; label: string } | null {
  if (!room || room === "TBA" || room.toLowerCase().includes("tba")) return null;
  const parts = room.split("-");
  if (parts.length >= 2) {
    const b = parts[0].trim().toUpperCase();
    const r = parts.slice(1).join("-").trim();
    return { building: b, roomNum: r, label: b };
  }
  return { building: room, roomNum: "", label: room };
}

export function getTransitGuidance(fromRoom?: string, toRoom?: string): string | null {
  if (!fromRoom || !toRoom || fromRoom === "TBA" || toRoom === "TBA") return null;
  const r1 = fromRoom.trim().toUpperCase();
  const r2 = toRoom.trim().toUpperCase();
  if (r1 === r2) {
    return `Same room (${fromRoom})`;
  }
  const b1 = parseBuildingCode(fromRoom);
  const b2 = parseBuildingCode(toRoom);
  if (b1 && b2) {
    if (b1.building === b2.building) {
      return `Stay in ${b1.label}`;
    }
    return `Move ${b1.building} → ${b2.building}`;
  }
  return `Move to ${toRoom}`;
}

interface TimelineClassItem {
  item: ScheduleItem;
  startMinutes: number;
  endMinutes: number;
  durationMinutes: number;
  isPast: boolean;
  isCurrent: boolean;
  isNext: boolean;
  hasConflict: boolean;
}

interface TimelineClassGroupItem {
  type: "class-group";
  id: string;
  classes: TimelineClassItem[];
  startMinutes: number;
  endMinutes: number;
  durationMinutes: number;
  isOverlapping: boolean;
}

interface TimelineBreakItem {
  type: "break";
  id: string;
  startMinutes: number;
  endMinutes: number;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  label: string;
  isPast: boolean;
  hasCurrentTime: boolean;
  currentTimeMinutes: number | null;
  currentTimeProgressPercent: number;
  fromRoom?: string;
  toRoom?: string;
  transitHint?: string | null;
}

type TimelineItem = TimelineClassGroupItem | TimelineBreakItem;

interface DayAgendaViewProps {
  items: ScheduleItem[];
  onSelectClass: (item: ScheduleItem) => void;
  selectedDate?: Date;
  initialDay?: DayOfWeek;
  onSelectDay?: (day: DayOfWeek) => void;
  onPrevWeek?: () => void;
  onNextWeek?: () => void;
  onToday?: () => void;
  isCurrentWeek?: boolean;
  onOpenSetup?: () => void;
}

/**
 * RoutineKit's signature Swiss Split-Column Schedule Row:
 * Left 3px course rail | Time column | Course title + single metadata line | Right Room Waypoint
 */
function AgendaClassRow({
  cls,
  onSelectClass,
  isConflictCard = false,
}: {
  cls: TimelineClassItem;
  onSelectClass: (item: ScheduleItem) => void;
  isConflictCard?: boolean;
}) {
  const { item, isCurrent, isNext, isPast } = cls;
  const resolvedTitle =
    (item.courseTitle || "").trim() || getCourseTitle(item.courseCode) || item.courseCode;
  const hasSeparateTitle = resolvedTitle.toLowerCase() !== item.courseCode.toLowerCase();
  const hasInstructor = Boolean(item.instructor && item.instructor !== "-");
  const duration = getSessionDuration(item.startTime, item.endTime);
  const courseColor = getCourseColor(item.courseCode);

  const railColor = isConflictCard
    ? "var(--status-conflict)"
    : isCurrent
    ? "var(--status-live)"
    : courseColor.rail;

  const statusBadges = (
    <>
      {isCurrent && (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10.5px] font-medium bg-[var(--status-live-surface)] text-[var(--status-live)] border border-[var(--status-live-border)] shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--status-live)] animate-pulse" />
          Live
        </span>
      )}
      {!isCurrent && isNext && (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10.5px] font-medium bg-[var(--accent-surface)] text-[var(--accent-text)] border border-[var(--accent-border)] shrink-0">
          Up next
        </span>
      )}
      {item.isRetake && (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10.5px] font-medium bg-[var(--status-retake-surface)] text-[var(--status-retake)] border border-[var(--status-retake-border)] shrink-0">
          Retake
        </span>
      )}
      {item.isCustom && (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10.5px] font-medium bg-[var(--status-custom-surface)] text-[var(--status-custom)] border border-[var(--status-custom-border)] shrink-0">
          Edited
        </span>
      )}
    </>
  );

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelectClass(item)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelectClass(item);
        }
      }}
      className={`group relative w-full rounded-xl border bg-[var(--surface-card)] pl-4 pr-3.5 py-3 sm:pl-5 sm:pr-4 sm:py-3.5 text-left transition-all duration-150 cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-[var(--brand-focus-ring)] active:scale-[0.997] overflow-hidden ${
        isConflictCard
          ? "border-[var(--status-conflict-border)] hover:border-[var(--status-conflict)]/60"
          : isCurrent
          ? "border-[var(--status-live-border)] ring-1 ring-[var(--status-live)]/15 shadow-xs"
          : "border-[var(--surface-border)] hover:border-[var(--brand-border)] hover:shadow-[var(--shadow-card-hover)]"
      } ${isPast ? "opacity-70 hover:opacity-100" : ""}`}
    >
      {/* Left 3px Course Identity Rail */}
      <span
        aria-hidden="true"
        className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-r-full transition-opacity"
        style={{ backgroundColor: railColor }}
      />

      {/* Mobile Layout (< sm): Compact 2-tier row */}
      <div className="sm:hidden space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`font-mono tabular-nums text-xs ${
              isCurrent
                ? "text-[var(--status-live)] font-medium"
                : "text-[var(--ink-muted)]"
            }`}
          >
            {formatTimeSlot12(item.startTime)} – {formatTimeSlot12(item.endTime)}
          </span>

          <span className="font-mono tabular-nums text-xs font-medium text-[var(--ink-primary)] bg-[var(--surface-elevated)] px-2 py-0.5 rounded-md shrink-0">
            {item.room || "TBA"}
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <h3 className="font-sans font-medium text-[15px] text-[var(--ink-primary)] tracking-tight leading-snug">
            {resolvedTitle}
          </h3>
          {statusBadges}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap text-xs text-[var(--ink-muted)]">
          {hasSeparateTitle && (
            <>
              <span className="font-medium text-[var(--ink-secondary)]">{item.courseCode}</span>
              <span className="text-[var(--ink-faint)]" aria-hidden="true">·</span>
            </>
          )}
          <span>{formatBatchSectionBadge(item)}</span>
          {hasInstructor && (
            <>
              <span className="text-[var(--ink-faint)]" aria-hidden="true">·</span>
              <span className="text-[var(--ink-secondary)]">{item.instructor}</span>
            </>
          )}
          {duration && (
            <>
              <span className="text-[var(--ink-faint)]" aria-hidden="true">·</span>
              <span className="font-mono text-[11px]">{duration}</span>
            </>
          )}
        </div>
      </div>

      {/* Desktop Layout (>= sm): Swiss Split-Column Schedule Row */}
      <div className="hidden sm:flex items-center gap-4">
        {/* Column 1: Fixed-width Time Logistics */}
        <div className="w-[82px] shrink-0 select-none">
          <div
            className={`font-mono tabular-nums text-[13px] font-medium leading-tight ${
              isCurrent ? "text-[var(--status-live)]" : "text-[var(--ink-primary)]"
            }`}
          >
            {formatTimeSlot12(item.startTime)}
          </div>
          <div className="font-mono tabular-nums text-[11.5px] text-[var(--ink-muted)] leading-tight mt-1">
            {formatTimeSlot12(item.endTime)}
          </div>
        </div>

        {/* Hairline Vertical Rule */}
        <div className="w-px self-stretch bg-[var(--surface-border-subtle)] shrink-0 my-0.5" />

        {/* Column 2: Course Title & Quiet Single-Line Metadata */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-sans font-medium text-[15px] text-[var(--ink-primary)] tracking-tight leading-snug truncate">
              {resolvedTitle}
            </h3>
            {statusBadges}
          </div>

          <div className="flex items-center gap-1.5 text-xs text-[var(--ink-muted)] mt-1 truncate">
            {hasSeparateTitle && (
              <>
                <span className="font-medium text-[var(--ink-secondary)]">{item.courseCode}</span>
                <span className="text-[var(--ink-faint)]" aria-hidden="true">·</span>
              </>
            )}
            <span>{formatBatchSectionBadge(item)}</span>
            {hasInstructor && (
              <>
                <span className="text-[var(--ink-faint)]" aria-hidden="true">·</span>
                <span className="text-[var(--ink-secondary)] font-medium">{item.instructor}</span>
              </>
            )}
            {duration && (
              <>
                <span className="text-[var(--ink-faint)]" aria-hidden="true">·</span>
                <span className="font-mono text-[11px]">{duration}</span>
              </>
            )}
          </div>
        </div>

        {/* Column 3: Right-Anchored Room Waypoint */}
        <div className="shrink-0 text-right pl-2">
          <div className="font-mono tabular-nums text-[13px] font-medium text-[var(--ink-primary)] leading-tight">
            {item.room || "TBA"}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function DayAgendaView({
  items,
  onSelectClass,
  selectedDate,
  initialDay,
  onSelectDay,
  onPrevWeek,
  onNextWeek,
  isCurrentWeek,
  onOpenSetup,
}: DayAgendaViewProps) {
  // Real current day in Asia/Dhaka
  const realCurrentDayName = useMemo(() => {
    return new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      timeZone: "Asia/Dhaka",
    }).format(new Date()) as DayOfWeek;
  }, []);

  const currentDayName = DAYS_ORDER.includes(realCurrentDayName)
    ? realCurrentDayName
    : "Saturday";

  const [internalDay, setInternalDay] = useState<DayOfWeek>(() => initialDay || currentDayName);
  const activeDay = initialDay !== undefined ? initialDay : internalDay;

  const handleDayChange = (day: DayOfWeek) => {
    if (initialDay === undefined) {
      setInternalDay(day);
    }
    if (onSelectDay) {
      onSelectDay(day);
    }
  };

  // Mobile horizontal swipe gestures between academic days
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current) return;
    const deltaX = e.changedTouches[0].clientX - touchStartRef.current.x;
    const deltaY = e.changedTouches[0].clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    if (Math.abs(deltaX) > 48 && Math.abs(deltaX) > Math.abs(deltaY) * 1.4) {
      const currentIndex = DAYS_ORDER.indexOf(activeDay);
      if (deltaX < 0 && currentIndex < DAYS_ORDER.length - 1) {
        handleDayChange(DAYS_ORDER[currentIndex + 1]);
      } else if (deltaX > 0 && currentIndex > 0) {
        handleDayChange(DAYS_ORDER[currentIndex - 1]);
      }
    }
  };

  // Precompute class counts per day for workload pips
  const classCountByDay = useMemo(() => {
    const map = new Map<DayOfWeek, number>();
    for (const d of DAYS_ORDER) map.set(d, 0);
    for (const item of items) {
      map.set(item.day, (map.get(item.day) || 0) + 1);
    }
    return map;
  }, [items]);

  // Academic week days (Saturday - Thursday) with real dates
  const weekDays = useMemo(() => {
    const today = getDhakaNow();
    const refDate = selectedDate || today;
    const sat = getSaturdayOfWeek(refDate);
    return getWeekDays(sat, today);
  }, [selectedDate]);

  // Previous and next week range labels for tooltips
  const { prevWeekLabel, nextWeekLabel } = useMemo(() => {
    const today = getDhakaNow();
    const refDate = selectedDate || today;
    const sat = getSaturdayOfWeek(refDate);

    const prevSat = new Date(sat.getFullYear(), sat.getMonth(), sat.getDate() - 7);
    const nextSat = new Date(sat.getFullYear(), sat.getMonth(), sat.getDate() + 7);

    return {
      prevWeekLabel: formatAcademicWeekRange(prevSat),
      nextWeekLabel: formatAcademicWeekRange(nextSat),
    };
  }, [selectedDate]);

  // Current time in Asia/Dhaka with 30s interval
  const [nowMinutes, setNowMinutes] = useState<number>(() => {
    const now = getDhakaNow();
    return now.getHours() * 60 + now.getMinutes();
  });

  useEffect(() => {
    const timer = setInterval(() => {
      const now = getDhakaNow();
      const currentMin = now.getHours() * 60 + now.getMinutes();
      setNowMinutes((prev) => (prev !== currentMin ? currentMin : prev));
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const isToday = useMemo(() => {
    const activeMeta = weekDays.find((d) => d.dayOfWeek === activeDay);
    return Boolean(activeMeta?.isToday);
  }, [weekDays, activeDay]);

  // Day classes sorted chronologically
  const dayItems = useMemo(() => {
    return items
      .filter((i) => i.day === activeDay)
      .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
  }, [items, activeDay]);

  // Upcoming/next class today
  const nextClassToday = useMemo(() => {
    if (!isToday || nowMinutes === null) return null;
    const nowTimeStr = formatMinutesToTime(nowMinutes);
    return dayItems.find((c) => c.endTime > nowTimeStr) || null;
  }, [dayItems, isToday, nowMinutes]);

  // Build timeline items with breaks and clustered overlaps
  const timelineItems = useMemo((): TimelineItem[] => {
    if (dayItems.length === 0) return [];

    const activeMeta = weekDays.find((d) => d.dayOfWeek === activeDay);
    const todayDhaka = getDhakaNow();
    const todayMidnight = new Date(
      todayDhaka.getFullYear(),
      todayDhaka.getMonth(),
      todayDhaka.getDate()
    ).getTime();
    const activeDateMidnight = activeMeta
      ? new Date(
          activeMeta.date.getFullYear(),
          activeMeta.date.getMonth(),
          activeMeta.date.getDate()
        ).getTime()
      : 0;
    const isPastDay = activeDateMidnight < todayMidnight;

    const sorted = [...dayItems].sort((a, b) => {
      const startA = timeToMinutes(a.startTime);
      const startB = timeToMinutes(b.startTime);
      if (startA !== startB) return startA - startB;
      const durA = timeToMinutes(a.endTime) - startA;
      const durB = timeToMinutes(b.endTime) - startB;
      return durB - durA;
    });

    type RawCluster = {
      items: ScheduleItem[];
      startMin: number;
      endMin: number;
    };

    const clusters: RawCluster[] = [];
    let curItems: ScheduleItem[] = [];
    let curClusterStart = 0;
    let curClusterEnd = -1;

    for (const item of sorted) {
      const start = timeToMinutes(item.startTime);
      const end = timeToMinutes(item.endTime);

      if (curItems.length === 0 || start < curClusterEnd) {
        if (curItems.length === 0) {
          curClusterStart = start;
        }
        curItems.push(item);
        curClusterEnd = Math.max(curClusterEnd, end);
      } else {
        clusters.push({
          items: curItems,
          startMin: curClusterStart,
          endMin: curClusterEnd,
        });
        curItems = [item];
        curClusterStart = start;
        curClusterEnd = end;
      }
    }
    if (curItems.length > 0) {
      clusters.push({
        items: curItems,
        startMin: curClusterStart,
        endMin: curClusterEnd,
      });
    }

    const result: TimelineItem[] = [];
    let maxEndMinutes = 0;

    for (let cIdx = 0; cIdx < clusters.length; cIdx++) {
      const cluster = clusters[cIdx];
      const startM = cluster.startMin;
      const endM = cluster.endMin;
      const clusterDurM = Math.max(15, endM - startM);
      const nextGroupId = `group-${cluster.items.map((i) => i.id).join("-")}`;

      if (cIdx > 0 && startM > maxEndMinutes) {
        const gapM = startM - maxEndMinutes;
        const startTimeStr = formatMinutesToTime(maxEndMinutes);
        const endTimeStr = formatMinutesToTime(startM);
        const durationLabel = getSessionDuration(startTimeStr, endTimeStr);

        const prevCluster = clusters[cIdx - 1];
        const prevItem = prevCluster?.items[prevCluster.items.length - 1];
        const nextItem = cluster?.items[0];
        const fromRoom = prevItem?.room;
        const toRoom = nextItem?.room;
        const transitHint = getTransitGuidance(fromRoom, toRoom);

        const hasNow =
          isToday &&
          nowMinutes !== null &&
          nowMinutes >= maxEndMinutes &&
          nowMinutes < startM;

        const progressPercent = hasNow
          ? Math.min(100, Math.max(0, ((nowMinutes! - maxEndMinutes) / gapM) * 100))
          : 0;

        const isBreakPast =
          isPastDay || (isToday && nowMinutes !== null && startM <= nowMinutes);

        result.push({
          type: "break",
          id: `break-${maxEndMinutes}-${startM}`,
          startMinutes: maxEndMinutes,
          endMinutes: startM,
          startTime: startTimeStr,
          endTime: endTimeStr,
          durationMinutes: gapM,
          label: `${durationLabel} break`,
          fromRoom,
          toRoom,
          transitHint,
          isPast: isBreakPast,
          hasCurrentTime: hasNow,
          currentTimeMinutes: nowMinutes,
          currentTimeProgressPercent: progressPercent,
        });
      }

      const classItems: TimelineClassItem[] = cluster.items.map((item) => {
        const itemStart = timeToMinutes(item.startTime);
        const itemEnd = timeToMinutes(item.endTime);
        const itemDur = Math.max(15, itemEnd - itemStart);
        const hasConflict = !!(
          (item.conflictsWith && item.conflictsWith.length > 0) ||
          cluster.items.length > 1
        );
        const isCurrent =
          isToday && nowMinutes !== null && nowMinutes >= itemStart && nowMinutes < itemEnd;
        const isNext = isToday && nextClassToday?.id === item.id;
        const isClassPast =
          isPastDay || (isToday && nowMinutes !== null && itemEnd <= nowMinutes);

        return {
          item,
          startMinutes: itemStart,
          endMinutes: itemEnd,
          durationMinutes: itemDur,
          isPast: isClassPast,
          isCurrent,
          isNext,
          hasConflict,
        };
      });

      result.push({
        type: "class-group",
        id: nextGroupId,
        classes: classItems,
        startMinutes: startM,
        endMinutes: endM,
        durationMinutes: clusterDurM,
        isOverlapping: cluster.items.length > 1,
      });

      maxEndMinutes = Math.max(maxEndMinutes, endM);
    }

    return result;
  }, [dayItems, activeDay, isToday, nowMinutes, nextClassToday, weekDays]);

  const { firstClassStart, lastClassEnd } = useMemo(() => {
    if (dayItems.length === 0) return { firstClassStart: 0, lastClassEnd: 0 };
    return {
      firstClassStart: timeToMinutes(dayItems[0].startTime),
      lastClassEnd: Math.max(...dayItems.map((i) => timeToMinutes(i.endTime))),
    };
  }, [dayItems]);

  const showBeforeClassesNow =
    isToday &&
    nowMinutes !== null &&
    dayItems.length > 0 &&
    nowMinutes < firstClassStart;

  const showAfterClassesNow =
    isToday &&
    nowMinutes !== null &&
    dayItems.length > 0 &&
    nowMinutes >= lastClassEnd;

  return (
    <div
      className="space-y-3.5 sm:space-y-5"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Architectural Underline Day Ribbon (Sticky below 52px masthead on mobile!) */}
      <div className="sticky top-[52px] z-30 -mx-3.5 px-3.5 pt-0.5 bg-[var(--surface-page)]/95 backdrop-blur-md sm:static sm:mx-0 sm:px-0 sm:pt-0 sm:bg-transparent sm:backdrop-blur-none flex items-center gap-0.5 sm:gap-1 border-b border-[var(--surface-border)]">
        {onPrevWeek && (
          <button
            type="button"
            onClick={onPrevWeek}
            title={`Previous week (${prevWeekLabel})`}
            aria-label={`Previous week (${prevWeekLabel})`}
            className="w-7 h-7 mb-2 rounded-lg flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer active:scale-95 shrink-0 outline-hidden focus-visible:ring-2 focus-visible:ring-[var(--brand-focus-ring)]"
          >
            <ChevronLeftIcon className="w-4 h-4" />
          </button>
        )}

        <div
          role="tablist"
          aria-label="Academic Days of the Week"
          className="grid grid-cols-6 flex-1 min-w-0"
        >
          {weekDays.map((dayMeta) => {
            const day = dayMeta.dayOfWeek;
            const count = classCountByDay.get(day) || 0;
            const isSelected = activeDay === day;
            const isTodayDay = dayMeta.isToday;
            const isOff = count === 0;
            const pipCount = Math.min(count, 4);

            return (
              <button
                key={day}
                role="tab"
                aria-selected={isSelected}
                type="button"
                onClick={() => handleDayChange(day)}
                title={`${dayMeta.dayOfWeek}, ${dayMeta.monthShort} ${dayMeta.dateNumber} (${
                  count > 0 ? `${count} ${count === 1 ? "class" : "classes"}` : "Off"
                })`}
                aria-label={`${dayMeta.monthShort} ${dayMeta.dateNumber}, ${dayMeta.dayOfWeek} (${
                  count > 0 ? `${count} ${count === 1 ? "class" : "classes"}` : "Off"
                })`}
                className={`relative pt-1.5 pb-2.5 px-1 min-h-[46px] flex flex-col items-center justify-center cursor-pointer transition-colors active:scale-95 outline-hidden select-none focus-visible:ring-2 focus-visible:ring-[var(--brand-focus-ring)] rounded-t-lg ${
                  isSelected
                    ? "text-[var(--ink-primary)]"
                    : isOff
                    ? "text-[var(--ink-faint)] hover:text-[var(--ink-muted)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {/* Day Name + Date Row */}
                <div className="flex flex-col sm:flex-row items-center gap-0.5 sm:gap-1.5 leading-none">
                  <span
                    className={`text-[11px] sm:text-xs font-sans ${
                      isTodayDay
                        ? "text-[var(--accent-text)] font-medium"
                        : isSelected
                        ? "text-[var(--ink-secondary)] font-medium"
                        : "font-normal"
                    }`}
                  >
                    {day.slice(0, 3)}
                  </span>
                  <span
                    className={`text-sm sm:text-[14px] font-mono tabular-nums ${
                      isSelected
                        ? "font-semibold text-[var(--ink-primary)]"
                        : isTodayDay
                        ? "font-semibold text-[var(--accent-text)]"
                        : "font-medium"
                    }`}
                  >
                    {dayMeta.dateNumber}
                  </span>
                </div>

                {/* Subtle Workload Pips (1-4 dots representing scheduled classes) */}
                <div className="h-2 flex items-center justify-center gap-[3px] mt-1.5">
                  {pipCount > 0 ? (
                    Array.from({ length: pipCount }).map((_, idx) => (
                      <span
                        key={idx}
                        className={`w-1 h-1 rounded-full transition-colors ${
                          isSelected
                            ? "bg-[var(--accent-primary)]"
                            : "bg-[var(--ink-faint)]/60"
                        }`}
                      />
                    ))
                  ) : (
                    <span className="w-1 h-1 rounded-full bg-transparent" />
                  )}
                </div>

                {/* Sliding Active Underline */}
                {isSelected && (
                  <motion.div
                    layoutId="activeDayRibbonUnderline"
                    transition={TRANSITIONS.spring}
                    className="absolute left-2 right-2 -bottom-px h-[2px] rounded-full bg-[var(--accent-primary)]"
                  />
                )}
              </button>
            );
          })}
        </div>

        {onNextWeek && (
          <button
            type="button"
            onClick={onNextWeek}
            title={`Next week (${nextWeekLabel})`}
            aria-label={`Next week (${nextWeekLabel})`}
            className="w-7 h-7 mb-2 rounded-lg flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer active:scale-95 shrink-0 outline-hidden focus-visible:ring-2 focus-visible:ring-[var(--brand-focus-ring)]"
          >
            <ChevronRightIcon className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Friday Weekend / Holiday Notice */}
      {isCurrentWeek !== false && realCurrentDayName === "Friday" && (
        <div className="py-2.5 px-3.5 bg-[var(--surface-card)] border border-[var(--surface-border)] rounded-xl flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)] shrink-0" />
            <span className="font-medium text-[var(--ink-primary)]">Friday · Weekly Holiday</span>
            <span className="text-[var(--ink-muted)] hidden sm:inline truncate">
              — No classes on Friday. Showing Saturday routine.
            </span>
          </div>
          <span className="text-[11px] font-medium text-[var(--ink-muted)] shrink-0">
            Weekend
          </span>
        </div>
      )}

      {/* Schedule Rows */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={activeDay}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.14, ease: "easeOut" }}
        >
          {items.length === 0 && onOpenSetup ? (
            <div className="py-14 text-center bg-[var(--surface-card)]/90 backdrop-blur-md rounded-2xl border border-[var(--surface-border)] space-y-4 px-5">
              <div className="w-11 h-11 rounded-2xl bg-[var(--accent-surface)] border border-[var(--accent-border)] flex items-center justify-center mx-auto text-[var(--accent-text)]">
                <ClockIcon className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-[var(--ink-primary)] tracking-tight">
                  Set up your DIU routine
                </h3>
                <p className="text-xs text-[var(--ink-muted)] max-w-xs mx-auto leading-relaxed">
                  Pick your department, batch, and section — or mix retake courses — to build your personal weekly timetable.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenSetup}
                className="inline-flex items-center justify-center h-9 px-4 rounded-xl bg-[var(--accent-primary)] hover:opacity-90 text-white text-xs font-medium shadow-xs transition-all cursor-pointer active:scale-95"
              >
                Choose Batch &amp; Section
              </button>
            </div>
          ) : dayItems.length === 0 ? (
            <div className="py-14 text-center bg-[var(--surface-card)]/90 backdrop-blur-md rounded-xl border border-[var(--surface-border)] space-y-2 px-4">
              <div className="w-10 h-10 rounded-xl bg-[var(--surface-elevated)] flex items-center justify-center mx-auto text-[var(--ink-muted)]">
                <ClockIcon className="w-5 h-5" />
              </div>
              <div className="space-y-0.5">
                <h3 className="text-sm sm:text-base font-medium text-[var(--ink-primary)]">
                  No classes on {activeDay}
                </h3>
                <p className="text-xs text-[var(--ink-muted)] max-w-xs mx-auto leading-relaxed">
                  You have a free day with no scheduled sessions in your routine.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {/* Now Indicator: Before First Class (Today Only) */}
              {showBeforeClassesNow && nowMinutes !== null && (
                <div className="px-3.5 py-2 rounded-xl border border-[var(--status-live-border)] bg-[var(--status-live-surface)] flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--status-live)] animate-pulse shrink-0" />
                    <span className="font-mono tabular-nums font-medium text-[var(--status-live)] shrink-0">
                      Starts in {formatMinutesDuration(Math.max(1, timeToMinutes(dayItems[0].startTime) - nowMinutes))}
                    </span>
                    <span className="text-[var(--ink-faint)]">·</span>
                    <span className="text-[var(--ink-secondary)] truncate">
                      {formatTimeSlot12(dayItems[0].startTime)}
                      {dayItems[0].room ? ` · ${dayItems[0].room}` : ""}
                    </span>
                  </div>
                  <span className="font-mono tabular-nums text-[11px] text-[var(--ink-muted)] shrink-0 hidden sm:inline">
                    {formatMinutesToTime12(nowMinutes)}
                  </span>
                </div>
              )}

              {/* Scheduled Classes & Quiet Inline Transit Breaks */}
              {timelineItems.map((timelineItem) => {
                // 1. Quiet Inline Break & Campus Transit Connector
                if (timelineItem.type === "break") {
                  return (
                    <div
                      key={timelineItem.id}
                      className={`flex items-center gap-2.5 pl-5 sm:pl-[46px] py-1 text-xs select-none ${
                        timelineItem.isPast ? "opacity-55" : ""
                      }`}
                    >
                      <div
                        className={`h-5 w-px border-l border-dashed shrink-0 ${
                          timelineItem.hasCurrentTime
                            ? "border-[var(--status-live)]"
                            : "border-[var(--brand-border)]"
                        }`}
                        aria-hidden="true"
                      />
                      <div className="flex items-center gap-1.5 flex-wrap text-[11.5px] text-[var(--ink-muted)] min-w-0">
                        {timelineItem.hasCurrentTime && (
                          <span className="w-1.5 h-1.5 rounded-full bg-[var(--status-live)] animate-pulse shrink-0" />
                        )}
                        <span className="font-medium text-[var(--ink-secondary)]">
                          {formatMinutesDuration(timelineItem.durationMinutes)} break
                        </span>
                        <span className="text-[var(--ink-faint)]" aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-[11px]">
                          {formatTimeSlot12(timelineItem.startTime)} –{" "}
                          {formatTimeSlot12(timelineItem.endTime)}
                        </span>
                        {timelineItem.transitHint && (
                          <>
                            <span
                              className="hidden sm:inline text-[var(--ink-faint)]"
                              aria-hidden="true"
                            >
                              ·
                            </span>
                            <span className="hidden sm:inline text-[var(--ink-muted)] truncate">
                              {timelineItem.transitHint}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  );
                }

                // 2. Overlapping Classes Group
                if (timelineItem.isOverlapping) {
                  const startStr = formatMinutesToTime(timelineItem.startMinutes);
                  const endStr = formatMinutesToTime(timelineItem.endMinutes);

                  return (
                    <div key={timelineItem.id} className="space-y-1.5 pt-0.5">
                      <div className="px-3.5 py-1.5 rounded-lg bg-[var(--status-conflict-surface)] border border-[var(--status-conflict-border)] text-xs text-[var(--status-conflict)] flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-medium min-w-0">
                          <AlertCircleIcon className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">
                            Time overlap · {formatTimeSlot12(startStr)} –{" "}
                            {formatTimeSlot12(endStr)}
                          </span>
                        </div>
                        <span className="text-[11px] opacity-80 hidden sm:inline shrink-0">
                          Tap a class to edit
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        {timelineItem.classes.map((cls) => (
                          <AgendaClassRow
                            key={cls.item.id}
                            cls={cls}
                            onSelectClass={onSelectClass}
                            isConflictCard
                          />
                        ))}
                      </div>
                    </div>
                  );
                }

                // 3. Single Class Split-Column Row
                const cls = timelineItem.classes[0];
                return (
                  <div key={timelineItem.id} id={timelineItem.id}>
                    <AgendaClassRow cls={cls} onSelectClass={onSelectClass} />
                  </div>
                );
              })}

              {/* Now Indicator: After Last Class (Today Only) */}
              {showAfterClassesNow && nowMinutes !== null && (
                <div className="flex items-center gap-2 pl-5 sm:pl-[46px] pt-1.5 text-xs text-[var(--ink-muted)]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--ink-faint)] shrink-0" />
                  <span className="font-mono tabular-nums text-[11px]">
                    {formatMinutesToTime12(nowMinutes)}
                  </span>
                  <span className="text-[var(--ink-faint)]">·</span>
                  <span>All classes finished for today</span>
                </div>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

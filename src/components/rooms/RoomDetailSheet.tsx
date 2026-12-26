"use client";

import React, { useMemo, useState } from "react";
import { DayOfWeek } from "@/types/routine";
import {
  RoomInfo,
  RoomTimeSlot,
  formatDurationCompact,
  getRoomDayTimeline,
} from "@/lib/routine/rooms";
import { formatTimeSlot12, timeToMinutes } from "@/lib/routine/calendarLayout";
import { formatBatchSectionBadge, formatCourseCode, timesOverlap } from "@/lib/routine/schedule";
import { getCourseTitle } from "@/lib/routine/courseCatalog";
import { getCourseColor } from "@/lib/routine/colors";
import ResponsiveSheet from "@/components/ui/ResponsiveSheet";
import { ClockIcon, XIcon } from "@/components/ui/Icons";

interface RoomDetailSheetProps {
  room: RoomInfo | null;
  departmentCode: string;
  academicDays: DayOfWeek[];
  dayStartTime: string;
  dayEndTime: string;
  selectedDay: DayOfWeek;
  selectedSlot: RoomTimeSlot;
  todayDay: DayOfWeek;
  isOpen: boolean;
  onClose: () => void;
}

export default function RoomDetailSheet({
  room,
  departmentCode,
  academicDays,
  dayStartTime,
  dayEndTime,
  selectedDay,
  selectedSlot,
  todayDay,
  isOpen,
  onClose,
}: RoomDetailSheetProps) {
  const [activeDay, setActiveDay] = useState<DayOfWeek>(selectedDay);

  const timeline = useMemo(() => {
    if (!room) return [];
    return getRoomDayTimeline(room, activeDay, dayStartTime, dayEndTime);
  }, [room, activeDay, dayStartTime, dayEndTime]);

  const dayStats = useMemo(() => {
    let classCount = 0;
    let freeMinutes = 0;
    for (const entry of timeline) {
      if (entry.type === "occupied") classCount++;
      else freeMinutes += entry.durationMinutes;
    }
    return { classCount, freeMinutes };
  }, [timeline]);

  if (!room) return null;

  return (
    <ResponsiveSheet
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={`Room ${room.room} schedule`}
      maxWidthClass="max-w-lg"
      mobileHeightClass="max-h-[88dvh]"
      desktopHeightClass="max-h-[85vh]"
    >
      {/* Header */}
      <div className="px-5 pt-3 sm:pt-5 pb-3.5 border-b border-[var(--surface-border)] flex items-start justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="font-mono text-lg font-semibold text-[var(--ink-primary)] tracking-tight">
              {room.room}
            </h2>
            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-[var(--surface-elevated)] text-[var(--ink-secondary)] border border-[var(--surface-border)]">
              {room.category === "lab" ? "Lab" : "Classroom"}
            </span>
          </div>
          <p className="text-xs text-[var(--ink-muted)] mt-0.5">
            {room.buildingLabel} · {room.totalWeeklyClasses} {departmentCode}{" "}
            {room.totalWeeklyClasses === 1 ? "class" : "classes"}/week
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close room details"
          className="w-8 h-8 rounded-xl flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer shrink-0"
        >
          <XIcon className="w-4 h-4" />
        </button>
      </div>

      {/* Day Switcher inside Sheet */}
      <div className="px-5 pt-3 pb-2.5 border-b border-[var(--surface-border)] bg-[var(--surface-page)]/40 shrink-0">
        <div
          className="grid gap-1"
          style={{ gridTemplateColumns: `repeat(${academicDays.length}, minmax(0, 1fr))` }}
        >
          {academicDays.map((day) => {
            const isSelected = day === activeDay;
            const isToday = day === todayDay;
            const count = room.classesByDay[day]?.length || 0;
            return (
              <button
                key={day}
                type="button"
                onClick={() => setActiveDay(day)}
                className={`relative py-1.5 px-1 rounded-lg text-center transition-all cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-[var(--brand-focus-ring)] ${
                  isSelected
                    ? "bg-[var(--surface-card)] text-[var(--ink-primary)] font-semibold shadow-xs border border-[var(--surface-border)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-elevated)]/60 border border-transparent"
                }`}
              >
                <div className="text-[11.5px] leading-tight flex items-center justify-center gap-1">
                  <span>{day.slice(0, 3)}</span>
                  {isToday && (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)] shrink-0"
                      title="Today"
                    />
                  )}
                </div>
                <div className="text-[10px] font-mono tabular-nums text-[var(--ink-faint)] mt-0.5">
                  {count}
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-2.5 flex items-center justify-between text-[11.5px] text-[var(--ink-muted)]">
          <span className="font-medium text-[var(--ink-secondary)]">{activeDay}</span>
          <span className="font-mono tabular-nums">
            {dayStats.classCount} {dayStats.classCount === 1 ? "class" : "classes"}
            {dayStats.freeMinutes > 0
              ? ` · ${formatDurationCompact(dayStats.freeMinutes)} free`
              : " · Fully booked"}
          </span>
        </div>
      </div>

      {/* Full-day Chronological Timeline */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2">
        {timeline.map((entry) => {
          const isSelectedWindow =
            activeDay === selectedDay &&
            timesOverlap(
              entry.startTime,
              entry.endTime,
              selectedSlot.startTime,
              selectedSlot.endTime
            );

          if (entry.type === "free") {
            return (
              <div
                key={entry.id}
                className={`rounded-xl border border-dashed px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                  isSelectedWindow
                    ? "border-[var(--status-live-border)] bg-[var(--status-live-surface)]"
                    : "border-[var(--surface-border)] bg-[var(--surface-page)]/50"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--status-live)]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--status-live)]" />
                      Free window
                    </span>
                    {isSelectedWindow && (
                      <span className="text-[10.5px] font-medium px-1.5 py-0.5 rounded-md bg-[var(--surface-card)] text-[var(--status-live)] border border-[var(--status-live-border)]">
                        Selected slot
                      </span>
                    )}
                  </div>
                  <p className="font-mono tabular-nums text-[11.5px] text-[var(--ink-muted)] mt-0.5">
                    {formatTimeSlot12(entry.startTime)} – {formatTimeSlot12(entry.endTime)}
                  </p>
                </div>

                <span className="font-mono tabular-nums text-xs font-medium text-[var(--ink-secondary)] shrink-0">
                  {formatDurationCompact(entry.durationMinutes)}
                </span>
              </div>
            );
          }

          const cls = entry.cls!;
          const courseColor = getCourseColor(cls.courseCode);
          const resolvedTitle =
            (cls.courseTitle || "").trim() || getCourseTitle(cls.courseCode) || cls.courseCode;
          const cleanCode = formatCourseCode(cls.courseCode);
          const hasSeparateTitle =
            resolvedTitle.replace(/\s+/g, "").toUpperCase() !== cleanCode;
          const badge = formatBatchSectionBadge(cls);
          const hasInstructor = Boolean(cls.instructor && cls.instructor !== "-");
          const dur = formatDurationCompact(
            timeToMinutes(cls.endTime) - timeToMinutes(cls.startTime)
          );

          return (
            <div
              key={entry.id}
              className={`relative rounded-xl border bg-[var(--surface-card)] pl-4 pr-3.5 py-3 overflow-hidden ${
                isSelectedWindow
                  ? "border-[var(--accent-border)] ring-1 ring-[var(--accent-primary)]/15"
                  : "border-[var(--surface-border)]"
              }`}
            >
              <span
                aria-hidden="true"
                className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-r-full"
                style={{ backgroundColor: courseColor.rail }}
              />

              <div className="flex items-center justify-between gap-2">
                <span className="font-mono tabular-nums text-[11.5px] text-[var(--ink-muted)] flex items-center gap-1">
                  <ClockIcon className="w-3 h-3 shrink-0 opacity-70" />
                  {formatTimeSlot12(cls.startTime)} – {formatTimeSlot12(cls.endTime)}
                </span>
                <span className="font-mono tabular-nums text-[11px] text-[var(--ink-faint)] shrink-0">
                  {dur}
                </span>
              </div>

              <div className="mt-1 flex items-center gap-2 flex-wrap">
                <span className="text-[13.5px] font-medium text-[var(--ink-primary)] leading-snug">
                  {resolvedTitle}
                </span>
                {cls.classType === "lab" && (
                  <span className="px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-[var(--surface-elevated)] text-[var(--ink-secondary)]">
                    Lab
                  </span>
                )}
              </div>

              <div className="mt-1 flex items-center gap-1.5 flex-wrap text-xs text-[var(--ink-muted)]">
                {hasSeparateTitle && (
                  <>
                    <span className="font-mono text-[11.5px]">{cleanCode}</span>
                    <span className="opacity-40">·</span>
                  </>
                )}
                <span className="font-mono text-[11.5px] text-[var(--ink-secondary)]">
                  {badge}
                </span>
                {hasInstructor && (
                  <>
                    <span className="opacity-40">·</span>
                    <span>
                      {cls.instructorName ? `${cls.instructor} (${cls.instructorName})` : cls.instructor}
                    </span>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer Disclaimer */}
      <div className="px-5 py-3 border-t border-[var(--surface-border)] bg-[var(--surface-page)]/50 pb-safe shrink-0">
        <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed">
          Derived from the official DIU {departmentCode} routine PDF. Shared rooms may occasionally host
          other departments.
        </p>
      </div>
    </ResponsiveSheet>
  );
}

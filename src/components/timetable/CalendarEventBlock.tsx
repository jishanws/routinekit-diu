"use client";

import React from "react";
import { ScheduleItem } from "@/types/routine";
import { PositionedEvent, formatTimeSlot12 } from "@/lib/routine/calendarLayout";
import { formatBatchSectionBadge } from "@/lib/routine/schedule";
import { getCourseColor } from "@/lib/routine/colors";
import { getCourseTitle } from "@/lib/routine/courseCatalog";
import { MapPinIcon } from "@/components/ui/Icons";

interface CalendarEventBlockProps {
  event: PositionedEvent;
  onSelectClass: (item: ScheduleItem) => void;
  compact?: boolean;
  isPast?: boolean;
  isCurrent?: boolean;
  showTime?: boolean;
}

export default function CalendarEventBlock({
  event,
  onSelectClass,
  compact = false,
  isPast = false,
  isCurrent = false,
  showTime = false,
}: CalendarEventBlockProps) {
  const { item, top, height, laneIndex, totalLanes } = event;
  const hasConflict = Boolean(item.conflictsWith && item.conflictsWith.length > 0);
  const isRetake = Boolean(item.isRetake);

  const leftPercent = (laneIndex / totalLanes) * 100;
  const widthPercent = 100 / totalLanes;

  const batchSecBadge = formatBatchSectionBadge(item);
  const courseColor = getCourseColor(item.courseCode);
  const resolvedTitle =
    (item.courseTitle || "").trim() || getCourseTitle(item.courseCode) || "";

  const railColor = hasConflict
    ? "var(--status-conflict)"
    : isCurrent
    ? "var(--status-live)"
    : courseColor.rail;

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
      style={{
        top: `${top}px`,
        height: `${height}px`,
        left: `calc(${leftPercent}% + 2px)`,
        width: `calc(${widthPercent}% - 4px)`,
      }}
      title={`${resolvedTitle ? `${resolvedTitle} · ` : ""}${item.courseCode} (${formatTimeSlot12(
        item.startTime
      )} – ${formatTimeSlot12(item.endTime)}) in ${item.room || "Room TBA"}${
        isPast ? " (Past)" : ""
      }`}
      className={`group absolute rounded-xl border text-left pl-2.5 pr-2 py-1.5 sm:pl-3 sm:pr-2.5 sm:py-2 transition-all duration-150 ease-out cursor-pointer overflow-hidden z-10 flex flex-col justify-start hover:z-20 hover:shadow-md hover:-translate-y-0.5 active:scale-[0.99] active:translate-y-0 outline-hidden focus-visible:ring-2 focus-visible:ring-[var(--brand-focus-ring)] ${
        hasConflict
          ? "bg-[var(--status-conflict-surface)] border-[var(--status-conflict-border)]"
          : isCurrent
          ? "bg-[var(--surface-card)] ring-1 ring-[var(--status-live)]/30 border-[var(--status-live-border)] shadow-xs"
          : isPast
          ? "bg-[var(--surface-elevated)]/60 border-[var(--surface-border-subtle)] opacity-65 text-[var(--ink-muted)]"
          : "bg-[var(--surface-card)] border-[var(--surface-border)] hover:border-[var(--brand-border)] shadow-2xs"
      }`}
    >
      {/* Subtle 2.5px Left Course Identity Rail */}
      <span
        aria-hidden="true"
        className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-r-full"
        style={{ backgroundColor: railColor }}
      />

      {/* Main Event Content Container */}
      <div className="flex flex-col justify-between h-full min-w-0">
        <div className="min-w-0">
          {/* Line 1: Course Title (or Code in compact mode) + Status Dots */}
          <div className="flex items-center gap-1.5 leading-tight truncate">
            {isCurrent && (
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--status-live)] opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[var(--status-live)]" />
              </span>
            )}

            {hasConflict && (
              <span
                title="Time slot overlap"
                className="w-1.5 h-1.5 rounded-full bg-[var(--status-conflict)] shrink-0"
              />
            )}

            <span
              className={`font-sans font-medium text-xs sm:text-[13px] tracking-tight truncate ${
                isPast ? "text-[var(--ink-muted)]" : "text-[var(--ink-primary)]"
              }`}
            >
              {!compact && resolvedTitle ? resolvedTitle : item.courseCode}
            </span>

            {compact && (
              <span className="font-sans font-normal text-[11px] text-[var(--ink-muted)] truncate shrink-0">
                · {batchSecBadge}
              </span>
            )}

            {isRetake && (
              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-sans font-medium bg-[var(--status-retake-surface)] text-[var(--status-retake)] border border-[var(--status-retake-border)] shrink-0">
                Retake
              </span>
            )}
            {item.isCustom && (
              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-sans font-medium bg-[var(--status-custom-surface)] text-[var(--status-custom)] border border-[var(--status-custom-border)] shrink-0">
                Edited
              </span>
            )}
          </div>

          {/* Line 2 (Non-compact when tall enough): Course Code + Section */}
          {!compact && resolvedTitle && height >= 64 && (
            <div className="text-[11px] font-sans text-[var(--ink-muted)] truncate mt-0.5">
              {item.courseCode} · {batchSecBadge}
            </div>
          )}

          {/* Line 3: Room & Instructor */}
          {height >= 44 && (
            <div className="flex items-center gap-1 text-[11px] font-sans text-[var(--ink-secondary)] truncate mt-0.5">
              <MapPinIcon className="w-3 h-3 text-[var(--ink-muted)] shrink-0" />
              <span className="font-mono text-[10.5px] truncate">{item.room || "TBA"}</span>
              {item.instructor && item.instructor !== "-" && (
                <>
                  <span className="text-[var(--ink-faint)]">·</span>
                  <span className="truncate font-medium text-[var(--ink-secondary)]">
                    {item.instructor}
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        {/* Optional Time Line */}
        {showTime && (
          <div className="text-[10px] font-mono text-[var(--ink-muted)] tabular-nums truncate">
            {formatTimeSlot12(item.startTime)} – {formatTimeSlot12(item.endTime)}
          </div>
        )}
      </div>
    </div>
  );
}

"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import * as Popover from "@radix-ui/react-popover";
import { motion, AnimatePresence } from "motion/react";
import { CohortBreakdown, ScheduleItem } from "@/types/routine";
import { getDepartmentMeta } from "@/lib/routine/departments";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  RotateCcwIcon,
  InfoIcon,
  SlidersIcon,
  AlertCircleIcon,
} from "@/components/ui/Icons";
import { formatAcademicWeekRange, formatThreeDayRange } from "@/lib/routine/calendarLayout";
import { extractTeachersFromSchedule } from "@/lib/routine/schedule";
import ResponsiveSheet, { useIsMobile } from "@/components/ui/ResponsiveSheet";

export type TimetableViewMode = "agenda" | "day" | "three-day" | "week";

interface TimetableHeroProps {
  cohort: CohortBreakdown;
  items?: ScheduleItem[];
  viewMode: TimetableViewMode;
  selectedDate: Date;
  isCurrentWeek: boolean;
  onReturnToCurrentWeek: () => void;
  viewSwitcher: React.ReactNode;
  onOpenSetup?: () => void;
  // Navigation for Grid modes (Day, 3-Day, Week)
  onPrev?: () => void;
  onNext?: () => void;
  onToday?: () => void;
}

export default function TimetableHero({
  cohort,
  items,
  viewMode,
  selectedDate,
  isCurrentWeek,
  onReturnToCurrentWeek,
  viewSwitcher,
  onOpenSetup,
  onPrev,
  onNext,
  onToday,
}: TimetableHeroProps) {
  const [isOverviewOpen, setIsOverviewOpen] = useState(false);
  const isMobile = useIsMobile();

  const isGridMode = viewMode !== "agenda";

  const dateRangeLabel = useMemo(() => {
    if (viewMode === "day") {
      return new Intl.DateTimeFormat("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
      }).format(selectedDate);
    }
    if (viewMode === "three-day") {
      return formatThreeDayRange(selectedDate);
    }
    if (viewMode === "week") {
      return formatAcademicWeekRange(selectedDate);
    }
    return null;
  }, [viewMode, selectedDate]);

  const hasBatch = Boolean(cohort.batch && cohort.batch !== "none");
  const hasSection = Boolean(cohort.section && cohort.section !== "none");
  const isStudentSelected = hasBatch && hasSection;

  const totalCourses = useMemo(() => {
    if (cohort.totalCoursesCount) return cohort.totalCoursesCount;
    if (items) return new Set(items.map((i) => i.courseCode)).size;
    return 0;
  }, [cohort.totalCoursesCount, items]);

  const classesPerWeek = useMemo(() => {
    if (cohort.classesPerWeek !== undefined) return cohort.classesPerWeek;
    if (items) return items.length;
    return 0;
  }, [cohort.classesPerWeek, items]);

  const semesterLabel = cohort.semesterLabel || "Fall 2026";
  const semesterShort = useMemo(() => {
    return semesterLabel.replace(/semester/i, "").trim();
  }, [semesterLabel]);

  const routineVersion = cohort.routineVersion || "V4.1";

  const retakeList = useMemo(() => {
    if (cohort.retakeCourses && cohort.retakeCourses.length > 0) return cohort.retakeCourses;
    if (items) {
      return Array.from(new Set(items.filter((i) => i.isRetake).map((i) => i.courseCode)));
    }
    return [];
  }, [cohort.retakeCourses, items]);

  const customList = useMemo(() => {
    if (cohort.customCourses && cohort.customCourses.length > 0) return cohort.customCourses;
    if (items) {
      return Array.from(new Set(items.filter((i) => i.isCustom).map((i) => i.courseCode)));
    }
    return [];
  }, [cohort.customCourses, items]);

  const othersList = useMemo(() => {
    if (cohort.otherCourses && cohort.otherCourses.length > 0) return cohort.otherCourses;
    if (items && cohort.batch && cohort.batch !== "none") {
      const bUpper = cohort.batch.trim().toUpperCase();
      return Array.from(
        new Set(
          items
            .filter(
              (i) =>
                !i.isRetake &&
                !i.isCustom &&
                i.batch &&
                i.batch !== "none" &&
                i.batch.trim().toUpperCase() !== bUpper
            )
            .map((i) => i.courseCode)
        )
      );
    }
    return [];
  }, [cohort.otherCourses, items, cohort.batch]);

  const conflictSummary = useMemo(() => {
    if (!items || cohort.conflictCount === 0) return null;
    const itemMap = new Map(items.map((x) => [x.id, x]));
    const pairs: string[] = [];
    const seen = new Set<string>();

    for (const it of items) {
      if (it.conflictsWith && it.conflictsWith.length > 0) {
        for (const otherId of it.conflictsWith) {
          const other = itemMap.get(otherId);
          if (other) {
            const sortedCodes = [it.courseCode, other.courseCode].sort().join(" & ");
            const dayShort = it.day.slice(0, 3);
            const key = `${sortedCodes}_${dayShort}`;
            if (!seen.has(key)) {
              seen.add(key);
              pairs.push(`${dayShort} ${it.startTime} (${sortedCodes})`);
            }
          }
        }
      }
    }

    if (pairs.length > 0) {
      return pairs.join(", ");
    }
    return `${cohort.conflictCount} overlap${cohort.conflictCount > 1 ? "s" : ""}`;
  }, [items, cohort.conflictCount]);

  const teachers = useMemo(() => {
    return extractTeachersFromSchedule(items);
  }, [items]);

  const extraCount = cohort.othersCount + cohort.retakeCount + cohort.customCount;

  const deptMeta = getDepartmentMeta(cohort.department);
  const cohortWord = deptMeta.cohortLabel;
  const headingLabel = useMemo(() => {
    if (isStudentSelected) {
      return `${cohortWord} ${cohort.batch} · Section ${cohort.section}`;
    }
    if (hasBatch) {
      return `${cohortWord} ${cohort.batch}`;
    }
    return "Custom Schedule";
  }, [isStudentSelected, hasBatch, cohortWord, cohort.batch, cohort.section]);

  const mobileHeadingLabel = useMemo(() => {
    if (isStudentSelected) {
      return `${cohortWord === "Batch" ? "Batch" : "L-T"} ${cohort.batch} · Sec ${cohort.section}`;
    }
    if (hasBatch) {
      return `${cohortWord === "Batch" ? "Batch" : "L-T"} ${cohort.batch}`;
    }
    return "Custom";
  }, [isStudentSelected, hasBatch, cohortWord, cohort.batch, cohort.section]);

  const hasAdjustments =
    cohort.retakeCount > 0 || cohort.customCount > 0 || cohort.othersCount > 0;

  const overviewBody = (
    <>
      {/* Header */}
      <div className="px-4 py-3 border-b border-[var(--surface-border-subtle)] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm sm:text-xs font-semibold text-[var(--ink-primary)] truncate">
            {headingLabel}
          </p>
          <p className="text-xs sm:text-[11px] text-[var(--ink-muted)] truncate">
            {semesterShort} · {deptMeta.code} {routineVersion}
          </p>
        </div>
        <span className="text-[11px] sm:text-[10px] font-mono font-medium px-2 py-0.5 rounded-md bg-[var(--surface-elevated)] text-[var(--ink-secondary)] border border-[var(--surface-border)] shrink-0">
          {routineVersion}
        </span>
      </div>

      {/* Compact 3-Column Metrics Strip */}
      <div className="grid grid-cols-3 divide-x divide-[var(--surface-border-subtle)] border-b border-[var(--surface-border-subtle)]">
        <div className="px-3.5 py-2.5">
          <span className="text-[11px] text-[var(--ink-muted)] block">Courses</span>
          <span className="text-sm font-mono font-semibold text-[var(--ink-primary)] tabular-nums">
            {totalCourses}
          </span>
        </div>
        <div className="px-3.5 py-2.5">
          <span className="text-[11px] text-[var(--ink-muted)] block">Weekly</span>
          <span className="text-sm font-mono font-semibold text-[var(--ink-primary)] tabular-nums">
            {classesPerWeek} cls
          </span>
        </div>
        <div className="px-3.5 py-2.5">
          <span className="text-[11px] text-[var(--ink-muted)] block">Overlaps</span>
          <span className="text-sm font-mono font-semibold text-[var(--ink-primary)] tabular-nums">
            {cohort.conflictCount}
          </span>
        </div>
      </div>

      {/* Body Details: Adjustments, Conflicts & Faculty */}
      <div className="p-4 sm:p-3.5 space-y-3 text-xs overflow-y-auto">
        {cohort.conflictCount > 0 && conflictSummary && (
          <div className="flex items-start gap-2 px-2.5 py-2 rounded-xl bg-[var(--status-conflict-surface)] border border-[var(--status-conflict-border)] text-[11px] text-[var(--status-conflict)]">
            <AlertCircleIcon className="w-3.5 h-3.5 text-[var(--status-conflict)] shrink-0 mt-0.5" />
            <span className="leading-snug">{conflictSummary}</span>
          </div>
        )}

        {hasAdjustments && (
          <div className="space-y-1.5">
            {cohort.retakeCount > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] text-[var(--ink-muted)] shrink-0">Retake:</span>
                {retakeList.map((cCode) => (
                  <span
                    key={cCode}
                    className="font-mono text-[11px] font-medium px-1.5 py-0.5 rounded-md bg-[var(--status-retake-surface)] text-[var(--status-retake)] border border-[var(--status-retake-border)]"
                  >
                    {cCode}
                  </span>
                ))}
              </div>
            )}

            {cohort.customCount > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] text-[var(--ink-muted)] shrink-0">Edited:</span>
                {customList.map((cCode) => (
                  <span
                    key={cCode}
                    className="font-mono text-[11px] font-medium px-1.5 py-0.5 rounded-md bg-[var(--status-custom-surface)] text-[var(--status-custom)] border border-[var(--status-custom-border)]"
                  >
                    {cCode}
                  </span>
                ))}
              </div>
            )}

            {cohort.othersCount > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] text-[var(--ink-muted)] shrink-0">Cross-batch:</span>
                {othersList.map((cCode) => (
                  <span
                    key={cCode}
                    className="font-mono text-[11px] font-medium px-1.5 py-0.5 rounded-md bg-[var(--surface-elevated)] text-[var(--ink-secondary)] border border-[var(--surface-border)]"
                  >
                    {cCode}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {teachers.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-[var(--ink-muted)]">
              <span>Faculty</span>
              <span className="font-mono tabular-nums">{teachers.length}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {teachers.map((teacher) => (
                <Link
                  key={teacher.initials}
                  href={`/teachers?q=${encodeURIComponent(teacher.initials)}`}
                  onClick={() => setIsOverviewOpen(false)}
                  className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-[var(--surface-elevated)] hover:bg-[var(--accent-surface)] border border-[var(--surface-border)] hover:border-[var(--accent-border)] text-[11px] font-mono font-medium text-[var(--ink-primary)] hover:text-[var(--accent-text)] transition-colors"
                  title={`Open ${teacher.initials}'s teacher profile & weekly schedule`}
                >
                  {teacher.initials}
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Footer Action: Direct link to Setup */}
      {onOpenSetup && (
        <div className="px-4 sm:px-3.5 py-3 sm:py-2.5 pb-[calc(0.875rem+env(safe-area-inset-bottom,0px))] sm:pb-2.5 border-t border-[var(--surface-border-subtle)] bg-[var(--surface-ground)]/50">
          <button
            type="button"
            onClick={() => {
              setIsOverviewOpen(false);
              onOpenSetup();
            }}
            className="w-full h-10 sm:h-8 px-3 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)] text-xs font-medium text-[var(--ink-primary)] transition-colors cursor-pointer flex items-center justify-center gap-1.5 active:scale-[0.99]"
          >
            <SlidersIcon className="w-3.5 h-3.5 text-[var(--accent-text)]" />
            <span>Change batch &amp; courses</span>
          </button>
        </div>
      )}
    </>
  );

  return (
    <div className="space-y-2">
      {/* Primary Header Row: Single-Row Identity (left) + Right-Aligned View Switcher (all viewports!) */}
      <div className="flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: Cohort Title + Quiet Metadata (Tappable on Mobile -> Native Bottom Sheet) */}
        <div className="min-w-0 flex-1">
          {isMobile ? (
            <button
              type="button"
              onClick={() => setIsOverviewOpen(true)}
              aria-label="Open routine overview"
              className="text-left min-w-0 max-w-full py-0.5 rounded-lg active:opacity-75 transition-opacity cursor-pointer block outline-hidden focus-visible:ring-2 focus-visible:ring-[var(--brand-focus-ring)]"
            >
              <div className="flex items-center gap-1 min-w-0">
                <h1 className="font-sans font-semibold text-[14.5px] text-[var(--ink-primary)] tracking-tight truncate">
                  {mobileHeadingLabel}
                </h1>
                {extraCount > 0 && (
                  <span className="inline-flex items-center px-1 py-0.2 rounded text-[10px] font-mono font-medium bg-[var(--surface-elevated)] text-[var(--ink-secondary)] border border-[var(--surface-border)] shrink-0">
                    +{extraCount}
                  </span>
                )}
                <InfoIcon className="w-3 h-3 text-[var(--ink-faint)] shrink-0 ml-0.5" />
              </div>
              <div className="flex items-center gap-1 text-[11px] text-[var(--ink-muted)] truncate mt-0.5">
                <span className="tabular-nums">
                  {totalCourses} {totalCourses === 1 ? "course" : "courses"}
                </span>
                <span className="text-[var(--ink-faint)]" aria-hidden="true">·</span>
                <span className="tabular-nums">{classesPerWeek}/wk</span>
                {cohort.conflictCount > 0 && (
                  <>
                    <span className="text-[var(--ink-faint)]" aria-hidden="true">·</span>
                    <span className="font-medium text-[var(--status-conflict)]">
                      {cohort.conflictCount} overlap{cohort.conflictCount > 1 ? "s" : ""}
                    </span>
                  </>
                )}
              </div>
            </button>
          ) : (
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <h1 className="font-sans font-semibold text-lg text-[var(--ink-primary)] tracking-tight truncate">
                  {headingLabel}
                </h1>

                {extraCount > 0 && (
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[11px] font-mono font-medium bg-[var(--surface-elevated)] text-[var(--ink-secondary)] border border-[var(--surface-border)] shrink-0">
                    +{extraCount}
                  </span>
                )}

                <Popover.Root open={isOverviewOpen} onOpenChange={setIsOverviewOpen}>
                  <Popover.Trigger asChild>
                    <button
                      type="button"
                      aria-label="View routine overview"
                      title="Routine overview"
                      className={`w-6 h-6 rounded-lg inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 outline-hidden focus-visible:ring-2 focus-visible:ring-[var(--brand-focus-ring)] ${
                        isOverviewOpen
                          ? "bg-[var(--surface-elevated)] text-[var(--ink-primary)]"
                          : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-elevated)]"
                      }`}
                    >
                      <InfoIcon className="w-3.5 h-3.5" />
                    </button>
                  </Popover.Trigger>

                  <Popover.Portal>
                    <Popover.Content
                      align="start"
                      sideOffset={8}
                      collisionPadding={12}
                      className="z-50 w-[340px] rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] shadow-xl overflow-hidden text-[var(--ink-primary)] animate-in fade-in zoom-in-95 duration-150 outline-hidden"
                    >
                      {overviewBody}
                    </Popover.Content>
                  </Popover.Portal>
                </Popover.Root>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap text-xs text-[var(--ink-muted)]">
                <span className="tabular-nums">
                  {totalCourses} {totalCourses === 1 ? "course" : "courses"}
                </span>
                <span className="text-[var(--ink-faint)]" aria-hidden="true">·</span>
                <span className="tabular-nums">{classesPerWeek} classes/wk</span>
                <span className="text-[var(--ink-faint)]" aria-hidden="true">·</span>
                <span>
                  {semesterShort} ({routineVersion})
                </span>
                {cohort.conflictCount > 0 && (
                  <>
                    <span className="text-[var(--ink-faint)]" aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => setIsOverviewOpen(true)}
                      className="inline-flex items-center gap-1 font-medium text-[var(--status-conflict)] hover:underline cursor-pointer"
                    >
                      <AlertCircleIcon className="w-3 h-3 shrink-0" />
                      <span>
                        {cohort.conflictCount} overlap{cohort.conflictCount > 1 ? "s" : ""}
                      </span>
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right: View Switcher (Right-Aligned on the Same Row on Mobile & Desktop!) */}
        <div className="shrink-0">{viewSwitcher}</div>
      </div>

      {/* Mobile Native Bottom Sheet for Routine Overview */}
      {isMobile && (
        <ResponsiveSheet
          open={isOverviewOpen}
          onOpenChange={setIsOverviewOpen}
          title="Routine Overview"
        >
          {overviewBody}
        </ResponsiveSheet>
      )}

      {/* Calendar Date Navigation Bar (Grid Modes Only: Day, 3-Day, Week) */}
      {isGridMode && onPrev && onNext && onToday && (
        <div className="flex items-center gap-2 pt-0.5">
          <div className="inline-flex items-center bg-[var(--surface-card)] border border-[var(--surface-border)] rounded-xl p-0.5 shadow-2xs shrink-0">
            <button
              type="button"
              onClick={onPrev}
              className="p-1.5 rounded-lg text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer"
              title={
                viewMode === "three-day"
                  ? "Previous 3 days"
                  : viewMode === "day"
                  ? "Previous day"
                  : "Previous week"
              }
              aria-label="Previous"
            >
              <ChevronLeftIcon className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onNext}
              className="p-1.5 rounded-lg text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer"
              title={
                viewMode === "three-day"
                  ? "Next 3 days"
                  : viewMode === "day"
                  ? "Next day"
                  : "Next week"
              }
              aria-label="Next"
            >
              <ChevronRightIcon className="w-3.5 h-3.5" />
            </button>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            {dateRangeLabel && (
              <motion.span
                key={dateRangeLabel}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.12 }}
                className="text-xs sm:text-sm font-sans font-medium text-[var(--ink-primary)] tracking-tight tabular-nums whitespace-nowrap shrink-0"
              >
                {dateRangeLabel}
              </motion.span>
            )}
          </AnimatePresence>

          <AnimatePresence initial={false}>
            {!isCurrentWeek && (
              <motion.button
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.15 }}
                type="button"
                onClick={onReturnToCurrentWeek}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-sans font-medium bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)] text-[var(--ink-primary)] border border-[var(--surface-border)] shadow-2xs transition-all cursor-pointer active:scale-95 shrink-0"
                title="Return to today"
              >
                <RotateCcwIcon className="w-3 h-3 text-[var(--ink-secondary)] shrink-0" />
                <span>Today</span>
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}

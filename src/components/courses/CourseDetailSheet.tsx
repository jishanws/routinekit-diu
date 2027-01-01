"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { CourseDirectoryItem, CourseOfferingGroup } from "@/lib/routine/courses";
import { formatTimeSlot12 } from "@/lib/routine/calendarLayout";
import { getCourseColor } from "@/lib/routine/colors";
import { DEFAULT_SETUP, loadSavedSetup, saveSetup } from "@/lib/storage/setupStore";
import ResponsiveSheet from "@/components/ui/ResponsiveSheet";
import { CheckIcon, PlusIcon, SearchIcon, XIcon } from "@/components/ui/Icons";

interface CourseDetailSheetProps {
  course: CourseDirectoryItem | null;
  departmentCode: string;
  isOpen: boolean;
  onClose: () => void;
}

export default function CourseDetailSheet({
  course,
  departmentCode,
  isOpen,
  onClose,
}: CourseDetailSheetProps) {
  const [query, setQuery] = useState("");
  const [retakeOnly, setRetakeOnly] = useState(false);
  const [addedKeys, setAddedKeys] = useState<Set<string>>(() => new Set());

  // Hydrate currently added course+section keys from localStorage when sheet opens
  useEffect(() => {
    if (!isOpen || !course) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      const saved = loadSavedSetup();
      const next = new Set<string>();
      if (saved) {
        const courseUpper = course.code.toUpperCase();
        for (const sel of saved.courses || []) {
          if (sel.courseCode.toUpperCase() === courseUpper) {
            const b = (sel.batch || "").toUpperCase();
            const s = (sel.section || "").toUpperCase();
            next.add(`${b}_${s}`);
          }
        }
      }
      setAddedKeys(next);
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, course]);

  const handleToggleOffering = (offering: CourseOfferingGroup) => {
    if (!course) return;
    const saved = loadSavedSetup() || { ...DEFAULT_SETUP, department: departmentCode };
    const courseUpper = course.code.toUpperCase();
    const targetBatch = (offering.batch || "").toUpperCase();
    const targetSection = (offering.section || "").toUpperCase();
    const matchKey = `${targetBatch}_${targetSection}`;

    const exists = saved.courses.some(
      (c) =>
        c.courseCode.toUpperCase() === courseUpper &&
        (c.batch || "").toUpperCase() === targetBatch &&
        (c.section || "").toUpperCase() === targetSection
    );

    if (exists) {
      const updated = {
        ...saved,
        courses: saved.courses.filter(
          (c) =>
            !(
              c.courseCode.toUpperCase() === courseUpper &&
              (c.batch || "").toUpperCase() === targetBatch &&
              (c.section || "").toUpperCase() === targetSection
            )
        ),
      };
      saveSetup(updated);
      setAddedKeys((prev) => {
        const next = new Set(prev);
        next.delete(matchKey);
        return next;
      });
      toast.info(`Removed ${course.displayCode} (${offering.badge}) from your routine`);
    } else {
      const updated = {
        ...saved,
        department: saved.department || departmentCode,
        mode: saved.batch && saved.batch !== "none" ? ("mixed" as const) : ("courses" as const),
        courses: [
          ...saved.courses,
          {
            courseCode: course.code,
            batch: offering.batch || undefined,
            section: offering.section,
            isRetake: offering.isRetake,
          },
        ],
      };
      saveSetup(updated);
      setAddedKeys((prev) => {
        const next = new Set(prev);
        next.add(matchKey);
        return next;
      });
      toast.success(`Added ${course.displayCode} (${offering.badge}) to your timetable`);
    }
  };

  const visibleOfferings = useMemo(() => {
    if (!course) return [];
    const q = query.trim().toLowerCase();
    return course.offerings.filter((o) => {
      if (retakeOnly && !o.isRetake) return false;
      if (!q) return true;
      const haystack = `${o.badge} ${o.teachers.join(" ")} ${o.meetings
        .map((m) => `${m.day} ${m.room}`)
        .join(" ")}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [course, query, retakeOnly]);

  if (!course) return null;

  const courseColor = getCourseColor(course.code);

  return (
    <ResponsiveSheet
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={`${course.displayCode} offerings`}
      maxWidthClass="max-w-lg"
      mobileHeightClass="max-h-[90dvh]"
      desktopHeightClass="max-h-[86vh]"
    >
      {/* Editorial Header */}
      <div className="px-5 pt-3.5 sm:pt-5 pb-3.5 border-b border-[var(--surface-border)] shrink-0">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: courseColor.rail }}
              />
              <span className="font-mono text-xs font-semibold text-[var(--ink-secondary)]">
                {course.displayCode}
              </span>
              {course.isLab && (
                <span className="px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-[var(--surface-elevated)] text-[var(--ink-secondary)]">
                  Lab
                </span>
              )}
              {course.hasRetake && (
                <span className="px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-[var(--status-retake-surface)] text-[var(--status-retake)] border border-[var(--status-retake-border)]">
                  Retake available
                </span>
              )}
            </div>

            <h2 className="text-[15.5px] sm:text-base font-semibold text-[var(--ink-primary)] tracking-tight leading-snug mt-1">
              {course.title}
            </h2>

            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              {departmentCode} · {course.sectionCount}{" "}
              {course.sectionCount === 1 ? "section" : "sections"} · {course.teachers.length}{" "}
              {course.teachers.length === 1 ? "teacher" : "teachers"}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close course offerings"
            className="w-8 h-8 rounded-xl flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer shrink-0"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        {/* Section Filter Bar */}
        {course.sectionCount > 4 && (
          <div className="mt-3 flex items-center gap-2">
            <div className="relative flex-1">
              <SearchIcon className="w-3.5 h-3.5 text-[var(--ink-faint)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter section, teacher, or day..."
                className="w-full h-8 pl-8 pr-3 rounded-lg bg-[var(--surface-page)] border border-[var(--surface-border)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-faint)] outline-hidden focus:border-[var(--accent-primary)]"
              />
            </div>

            {course.hasRetake && (
              <button
                type="button"
                onClick={() => setRetakeOnly((prev) => !prev)}
                className={`h-8 px-2.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer shrink-0 ${
                  retakeOnly
                    ? "bg-[var(--status-retake-surface)] text-[var(--status-retake)] border-[var(--status-retake-border)]"
                    : "bg-[var(--surface-page)] text-[var(--ink-muted)] border-[var(--surface-border)] hover:text-[var(--ink-primary)]"
                }`}
              >
                Retake
              </button>
            )}
          </div>
        )}
      </div>

      {/* Section Offerings List */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2">
        {visibleOfferings.length === 0 ? (
          <p className="text-xs text-[var(--ink-muted)] text-center py-8">
            No matching sections found.
          </p>
        ) : (
          visibleOfferings.map((offering) => {
            const offeringMatchKey = `${(offering.batch || "").toUpperCase()}_${(offering.section || "").toUpperCase()}`;
            const isAdded = addedKeys.has(offeringMatchKey);

            return (
            <div
              key={offering.key}
              className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-card)] px-3.5 py-2.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono text-xs font-semibold text-[var(--ink-primary)]">
                    {offering.badge}
                  </span>
                  {offering.isRetake && (
                    <span className="px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-[var(--status-retake-surface)] text-[var(--status-retake)] border border-[var(--status-retake-border)]">
                      Retake
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {offering.teachers.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                      {offering.teachers.map((t) => (
                        <Link
                          key={t}
                          href={`/teachers?q=${encodeURIComponent(t)}`}
                          onClick={onClose}
                          className="font-mono text-[11px] text-[var(--accent-text)] hover:underline"
                        >
                          {t}
                        </Link>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => handleToggleOffering(offering)}
                    title={isAdded ? "Remove from my timetable" : "Add section to my timetable"}
                    className={`h-6 px-2 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer active:scale-95 border ${
                      isAdded
                        ? "bg-[var(--accent-surface)] text-[var(--accent-text)] border-[var(--accent-border)]"
                        : "bg-[var(--surface-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border-[var(--surface-border)]"
                    }`}
                  >
                    {isAdded ? (
                      <>
                        <CheckIcon className="w-3 h-3 shrink-0" />
                        <span>Added</span>
                      </>
                    ) : (
                      <>
                        <PlusIcon className="w-3 h-3 shrink-0" />
                        <span>Add</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                {offering.meetings.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 text-[11.5px] text-[var(--ink-muted)]"
                  >
                    <span className="font-mono tabular-nums">
                      <span className="font-sans font-medium text-[var(--ink-secondary)]">
                        {m.day.slice(0, 3)}
                      </span>{" "}
                      {formatTimeSlot12(m.startTime)} – {formatTimeSlot12(m.endTime)}
                    </span>
                    {m.room && m.room !== "TBA" ? (
                      <Link
                        href={`/rooms?q=${encodeURIComponent(m.room)}`}
                        onClick={onClose}
                        title={`View room ${m.room} schedule`}
                        className="font-mono text-[var(--ink-primary)] hover:text-[var(--accent-text)] hover:underline transition-colors shrink-0"
                      >
                        {m.room}
                      </Link>
                    ) : (
                      <span className="font-mono text-[var(--ink-primary)] shrink-0">
                        TBA
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
            );
          })
        )}
      </div>

      {/* Footer */}
      <div className="px-5 py-2.5 border-t border-[var(--surface-border)] bg-[var(--surface-page)]/50 pb-safe shrink-0">
        <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed">
          All offered sections derived directly from the official DIU {departmentCode} routine.
        </p>
      </div>
    </ResponsiveSheet>
  );
}

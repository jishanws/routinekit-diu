"use client";

import React, { useMemo, useState } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { PublishedRoutine } from "@/types/routine";
import { CourseDirectoryItem, buildCourseDirectory } from "@/lib/routine/courses";
import {
  COMING_SOON_DEPARTMENTS,
  DepartmentCode,
  SUPPORTED_DEPARTMENTS,
  getDepartmentMeta,
} from "@/lib/routine/departments";
import { getCourseColor } from "@/lib/routine/colors";
import CourseDetailSheet from "@/components/courses/CourseDetailSheet";
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  SearchIcon,
  XIcon,
} from "@/components/ui/Icons";

type CourseFilter = "all" | "theory" | "lab" | "retake";

interface CoursesExplorerProps {
  routine: PublishedRoutine;
  department: DepartmentCode;
  onDepartmentChange: (dept: DepartmentCode) => void;
}

export default function CoursesExplorer({
  routine,
  department,
  onDepartmentChange,
}: CoursesExplorerProps) {
  const deptMeta = useMemo(() => getDepartmentMeta(department), [department]);
  const directory = useMemo(() => buildCourseDirectory(routine), [routine]);

  const [searchQuery, setSearchQuery] = useState(() => {
    if (typeof window === "undefined") return "";
    return new URLSearchParams(window.location.search).get("q") || "";
  });
  const [filter, setFilter] = useState<CourseFilter>("all");
  const [selectedCourse, setSelectedCourse] = useState<CourseDirectoryItem | null>(null);

  const counts = useMemo(() => {
    let theory = 0;
    let lab = 0;
    let retake = 0;
    for (const c of directory) {
      if (c.isLab) lab++;
      else theory++;
      if (c.hasRetake) retake++;
    }
    return { all: directory.length, theory, lab, retake };
  }, [directory]);

  const visibleCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return directory.filter((c) => {
      if (filter === "theory" && c.isLab) return false;
      if (filter === "lab" && !c.isLab) return false;
      if (filter === "retake" && !c.hasRetake) return false;
      if (q && !c.searchText.includes(q)) return false;
      return true;
    });
  }, [directory, filter, searchQuery]);

  return (
    <div className="max-w-3xl mx-auto space-y-3.5 sm:space-y-4">
      {/* Header Row */}
      <div className="flex items-end justify-between gap-3 pt-0.5">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-semibold text-[var(--ink-primary)] tracking-tight">
            Courses
          </h1>
          <p className="text-xs text-[var(--ink-muted)] mt-0.5">
            {deptMeta.shortName} · {counts.all} offered courses in {routine.routine_version}
          </p>
        </div>

        {/* Clean Department Dropdown */}
        <DropdownMenu.Root modal={false}>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              aria-label="Select department"
              className="h-8 px-2.5 sm:px-3 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-card)] hover:border-[var(--brand-border)] text-[var(--ink-primary)] text-xs font-medium transition-colors cursor-pointer active:scale-95 inline-flex items-center gap-1.5 outline-hidden focus-visible:ring-2 focus-visible:ring-[var(--brand-focus-ring)] shrink-0"
            >
              <span className="font-mono">{department}</span>
              <ChevronDownIcon className="w-3.5 h-3.5 text-[var(--ink-muted)] shrink-0" />
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={6}
              className="z-[120] min-w-[210px] bg-[var(--surface-card)] border border-[var(--surface-border)] rounded-xl shadow-xl p-1.5 space-y-0.5 animate-in fade-in zoom-in-95 duration-150 text-[var(--ink-primary)]"
            >
              <DropdownMenu.Label className="px-2.5 py-1 text-[11px] font-sans font-medium text-[var(--ink-muted)]">
                Department
              </DropdownMenu.Label>
              {SUPPORTED_DEPARTMENTS.map((d) => {
                const isSelected = d.code === department;
                return (
                  <DropdownMenu.Item
                    key={d.code}
                    onSelect={() => onDepartmentChange(d.code)}
                    className={`px-2.5 py-2 rounded-lg text-xs font-sans flex items-center justify-between cursor-pointer outline-hidden select-none transition-colors ${
                      isSelected
                        ? "bg-[var(--accent-surface)] text-[var(--accent-text)] font-medium"
                        : "hover:bg-[var(--surface-elevated)] text-[var(--ink-primary)]"
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-medium">{d.code}</span>
                      <span className="text-[11px] text-[var(--ink-muted)]">{d.shortName}</span>
                    </div>
                    {isSelected && (
                      <CheckIcon className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0" />
                    )}
                  </DropdownMenu.Item>
                );
              })}
              <div className="h-px bg-[var(--surface-border-subtle)] my-1" />
              {COMING_SOON_DEPARTMENTS.map((d) => (
                <div
                  key={d.code}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-sans flex items-center justify-between opacity-50 cursor-not-allowed select-none text-[var(--ink-muted)]"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono">{d.code}</span>
                    <span className="text-[11px] truncate max-w-[105px]">{d.label}</span>
                  </div>
                  <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[var(--surface-elevated)] text-[var(--ink-muted)] shrink-0">
                    Soon
                  </span>
                </div>
              ))}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>

      {/* Search + Filter Strip */}
      <div className="space-y-2.5">
        <div className="relative">
          <SearchIcon className="w-4 h-4 text-[var(--ink-faint)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search course code, title, or teacher..."
            aria-label="Search courses"
            className="w-full h-10 pl-10 pr-9 rounded-xl bg-[var(--surface-card)] border border-[var(--surface-border)] text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-faint)] outline-hidden focus:border-[var(--accent-primary)] focus:ring-2 focus:ring-[var(--brand-focus-ring)] transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear course search"
              className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-elevated)] absolute right-1.5 top-1/2 -translate-y-1/2 transition-colors cursor-pointer"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <div className="inline-flex items-center p-0.5 rounded-xl bg-[var(--surface-elevated)] border border-[var(--surface-border)]">
            {(
              [
                { id: "all", label: "All", count: counts.all },
                { id: "theory", label: "Theory", count: counts.theory },
                { id: "lab", label: "Labs", count: counts.lab },
                ...(counts.retake > 0
                  ? [{ id: "retake" as const, label: "Retake", count: counts.retake }]
                  : []),
              ] as { id: CourseFilter; label: string; count: number }[]
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`h-7 px-2.5 rounded-[9px] text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                    active
                      ? "bg-[var(--surface-card)] text-[var(--ink-primary)] shadow-xs"
                      : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="font-mono tabular-nums text-[10.5px] opacity-70">
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Signature Split-Column Course Index */}
      {visibleCourses.length === 0 ? (
        <div className="rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] px-6 py-12 text-center">
          <p className="text-sm font-medium text-[var(--ink-primary)]">
            No matching courses found
          </p>
          <p className="text-xs text-[var(--ink-muted)] mt-1">
            Try searching by course code, title, or clearing your filter.
          </p>
        </div>
      ) : (
        <div className="space-y-1.5">
          {visibleCourses.map((course) => {
            const color = getCourseColor(course.code);
            return (
              <button
                key={course.code}
                type="button"
                onClick={() => setSelectedCourse(course)}
                className="group relative w-full rounded-xl border border-[var(--surface-border)] bg-[var(--surface-card)] hover:border-[var(--brand-border)] hover:shadow-[var(--shadow-card-hover)] pl-4 pr-3 sm:pl-4.5 sm:pr-4 py-2.5 sm:py-3 text-left transition-all duration-150 cursor-pointer active:scale-[0.997] outline-hidden focus-visible:ring-2 focus-visible:ring-[var(--brand-focus-ring)] overflow-hidden flex items-center justify-between gap-3"
              >
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full"
                  style={{ backgroundColor: color.rail }}
                />

                <div className="min-w-0 flex-1">
                  <div className="min-w-0">
                    <span className="text-[13.5px] sm:text-sm font-semibold text-[var(--ink-primary)] line-clamp-2 leading-snug">
                      {course.title}
                    </span>
                  </div>

                  <div className="mt-1 flex items-center gap-1.5 flex-wrap text-xs text-[var(--ink-muted)]">
                    <span className="font-mono text-[11px] font-medium text-[var(--ink-secondary)] bg-[var(--surface-elevated)] px-1.5 py-0.5 rounded-md">
                      {course.displayCode}
                    </span>
                    {course.isLab && (
                      <span className="px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-[var(--surface-elevated)] text-[var(--ink-muted)]">
                        Lab
                      </span>
                    )}
                    <span className="opacity-35">·</span>
                    <span>
                      {course.teachers.length}{" "}
                      {course.teachers.length === 1 ? "teacher" : "teachers"}
                    </span>
                    {course.hasRetake && (
                      <>
                        <span className="opacity-35">·</span>
                        <span className="text-[11px] font-medium text-[var(--status-retake)]/85">
                          Retake
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0 text-right">
                  <div>
                    <div className="font-mono tabular-nums text-xs font-medium text-[var(--ink-primary)]">
                      {course.sectionCount} {course.sectionCount === 1 ? "sec" : "secs"}
                    </div>
                    <p className="font-mono tabular-nums text-[10.5px] text-[var(--ink-faint)] mt-0.5">
                      {course.totalClasses} cls/wk
                    </p>
                  </div>
                  <ChevronRightIcon className="w-4 h-4 text-[var(--ink-faint)] group-hover:text-[var(--ink-secondary)] group-hover:translate-x-0.5 transition-all shrink-0 hidden sm:block" />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Course Offerings Sheet */}
      <CourseDetailSheet
        key={selectedCourse ? `${department}-${selectedCourse.code}` : "none"}
        course={selectedCourse}
        departmentCode={department}
        isOpen={selectedCourse !== null}
        onClose={() => setSelectedCourse(null)}
      />
    </div>
  );
}

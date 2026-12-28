"use client";

import React, { useEffect, useMemo, useState } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { DayOfWeek, PublishedRoutine, TeacherProfileRecord } from "@/types/routine";
import { TeacherRecord, buildTeacherDirectory } from "@/lib/routine/teachers";
import {
  COMING_SOON_DEPARTMENTS,
  DepartmentCode,
  SUPPORTED_DEPARTMENTS,
  getDepartmentMeta,
} from "@/lib/routine/departments";
import TeacherAvatar from "@/components/teachers/TeacherAvatar";
import TeacherProfileSheet from "@/components/teachers/TeacherProfileSheet";
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  SearchIcon,
  XIcon,
} from "@/components/ui/Icons";

type TeacherFilter = "all" | "in-class" | "profiles";

interface TeachersExplorerProps {
  routine: PublishedRoutine;
  profiles?: Record<string, TeacherProfileRecord> | null;
  department: DepartmentCode;
  onDepartmentChange: (dept: DepartmentCode) => void;
}

export default function TeachersExplorer({
  routine,
  profiles,
  department,
  onDepartmentChange,
}: TeachersExplorerProps) {
  const deptMeta = useMemo(() => getDepartmentMeta(department), [department]);
  const [nowTick, setNowTick] = useState(0);

  // Refresh live Dhaka in-class indicators once per minute
  useEffect(() => {
    const id = setInterval(() => setNowTick((t) => t + 1), 60_000);
    return () => clearInterval(id);
  }, []);

  const directory = useMemo(() => {
    void nowTick;
    return buildTeacherDirectory(routine, profiles);
  }, [routine, profiles, nowTick]);

  const [searchQuery, setSearchQuery] = useState(() => {
    if (typeof window === "undefined") return "";
    return new URLSearchParams(window.location.search).get("q") || "";
  });
  const [filter, setFilter] = useState<TeacherFilter>("all");
  const [selectedTeacher, setSelectedTeacher] = useState<TeacherRecord | null>(null);

  const counts = useMemo(() => {
    let inClass = 0;
    let withProfile = 0;
    for (const t of directory) {
      if (t.liveStatus.kind === "in-class") inClass++;
      if (t.hasFullName) withProfile++;
    }
    return { all: directory.length, inClass, withProfile };
  }, [directory]);

  const visibleTeachers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return directory.filter((t) => {
      if (filter === "in-class" && t.liveStatus.kind !== "in-class") return false;
      if (filter === "profiles" && !t.hasFullName) return false;
      if (q && !t.searchText.includes(q)) return false;
      return true;
    });
  }, [directory, filter, searchQuery]);

  return (
    <div className="max-w-3xl mx-auto space-y-3.5 sm:space-y-4">
      {/* Top Header Row */}
      <div className="flex items-end justify-between gap-3 pt-0.5">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-semibold text-[var(--ink-primary)] tracking-tight">
            Teachers
          </h1>
          <p className="text-xs text-[var(--ink-muted)] mt-0.5">
            {deptMeta.shortName} · {counts.all} faculty in {routine.routine_version}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Clean Department Dropdown (matches Rooms & Setup) */}
          <DropdownMenu.Root modal={false}>
            <DropdownMenu.Trigger asChild>
              <button
                type="button"
                aria-label="Select department"
                className="h-8 px-2.5 sm:px-3 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-card)] hover:border-[var(--brand-border)] text-[var(--ink-primary)] text-xs font-medium transition-colors cursor-pointer active:scale-95 inline-flex items-center gap-1.5 outline-hidden focus-visible:ring-2 focus-visible:ring-[var(--brand-focus-ring)]"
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
                        <span className="text-[11px] text-[var(--ink-muted)]">
                          {d.shortName}
                        </span>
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
      </div>

      {/* Search + Quick Filter Strip */}
      <div className="space-y-2.5">
        <div className="relative">
          <SearchIcon className="w-4 h-4 text-[var(--ink-faint)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search name, initial, or course (e.g. MAIT)..."
            aria-label="Search teachers"
            className="w-full h-10 pl-10 pr-9 rounded-xl bg-[var(--surface-card)] border border-[var(--surface-border)] text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-faint)] outline-hidden focus:border-[var(--accent-primary)] focus:ring-2 focus:ring-[var(--brand-focus-ring)] transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear teacher search"
              className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-elevated)] absolute right-1.5 top-1/2 -translate-y-1/2 transition-colors cursor-pointer"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center p-0.5 rounded-xl bg-[var(--surface-elevated)] border border-[var(--surface-border)]">
            {(
              [
                { id: "all", label: "All", count: counts.all },
                ...(counts.inClass > 0
                  ? [{ id: "in-class" as const, label: "In class now", count: counts.inClass }]
                  : []),
                ...(counts.withProfile < counts.all
                  ? [{ id: "profiles" as const, label: "Full profiles", count: counts.withProfile }]
                  : []),
              ] as { id: TeacherFilter; label: string; count: number }[]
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
                  {tab.id === "in-class" && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--status-live)] animate-pulse" />
                  )}
                  <span>{tab.label}</span>
                  <span className="font-mono tabular-nums text-[10.5px] opacity-70">
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <span className="hidden sm:inline text-[11px] text-[var(--ink-faint)]">
            Dots show on-campus teaching days
          </span>
        </div>
      </div>

      {/* RoutineKit Signature Split-Column Editorial Index */}
      {visibleTeachers.length === 0 ? (
        <div className="rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] px-6 py-12 text-center">
          <p className="text-sm font-medium text-[var(--ink-primary)]">
            No matching teachers found
          </p>
          <p className="text-xs text-[var(--ink-muted)] mt-1">
            Try searching by teacher initial, full name, or course code.
          </p>
          {(searchQuery || filter !== "all") && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setFilter("all");
              }}
              className="mt-3.5 h-8 px-3.5 rounded-xl text-xs font-medium bg-[var(--surface-elevated)] text-[var(--ink-primary)] border border-[var(--surface-border)] hover:border-[var(--brand-border)] transition-colors cursor-pointer"
            >
              Reset search
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-1.5">
          {visibleTeachers.map((teacher) => (
            <TeacherIndexRow
              key={teacher.initials}
              teacher={teacher}
              academicDays={deptMeta.academicDays}
              onSelect={() => setSelectedTeacher(teacher)}
            />
          ))}
        </div>
      )}

      {/* Teacher Profile Bottom Sheet / Modal */}
      <TeacherProfileSheet
        key={selectedTeacher ? `${department}-${selectedTeacher.initials}` : "none"}
        teacher={selectedTeacher}
        academicDays={deptMeta.academicDays}
        isOpen={selectedTeacher !== null}
        onClose={() => setSelectedTeacher(null)}
      />
    </div>
  );
}

function TeacherIndexRow({
  teacher,
  academicDays,
  onSelect,
}: {
  teacher: TeacherRecord;
  academicDays: DayOfWeek[];
  onSelect: () => void;
}) {
  const isInClass = teacher.liveStatus.kind === "in-class";
  const isUpcoming = teacher.liveStatus.kind === "upcoming";
  const topCourses = teacher.courses.slice(0, 3).map((c) => c.code);
  const extraCourses = Math.max(0, teacher.courses.length - 3);

  const railColor = isInClass
    ? "var(--status-live)"
    : isUpcoming
    ? "var(--accent-primary)"
    : "var(--ink-faint)";

  return (
    <button
      type="button"
      onClick={onSelect}
      className="group relative w-full rounded-xl border border-[var(--surface-border)] bg-[var(--surface-card)] hover:border-[var(--brand-border)] hover:shadow-[var(--shadow-card-hover)] pl-4 pr-3 sm:pl-4.5 sm:pr-4 py-2.5 sm:py-3 text-left transition-all duration-150 cursor-pointer active:scale-[0.997] outline-hidden focus-visible:ring-2 focus-visible:ring-[var(--brand-focus-ring)] overflow-hidden flex items-center justify-between gap-3"
    >
      {/* Left 3px Status Rail (matching RoutineKit Agenda & Rooms) */}
      <span
        aria-hidden="true"
        className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full"
        style={{
          backgroundColor: railColor,
          opacity: isInClass || isUpcoming ? 1 : 0.35,
        }}
      />

      {/* Left: Squircle Avatar + Identity */}
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <TeacherAvatar
          photoUrl={teacher.photoUrl}
          initials={teacher.avatarInitials}
          name={teacher.displayName}
          size="md"
        />

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[13.5px] sm:text-sm font-semibold text-[var(--ink-primary)] truncate">
                {teacher.displayName}
              </span>
              <span className="font-mono text-[10px] sm:text-[10.5px] font-medium text-[var(--ink-secondary)] bg-[var(--surface-elevated)] px-1.5 py-0.5 rounded-md shrink-0">
                {teacher.initials}
              </span>
            </div>

            {/* Mobile-only compact live dot or class count on row 1 right */}
            <span className="sm:hidden shrink-0 font-mono tabular-nums text-[10.5px] text-[var(--ink-muted)]">
              {isInClass && teacher.liveStatus.currentSession ? (
                <span className="inline-flex items-center gap-1 text-[var(--status-live)] font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--status-live)] animate-pulse" />
                  {teacher.liveStatus.currentSession.room}
                </span>
              ) : (
                `${teacher.weeklyClasses.length} cls`
              )}
            </span>
          </div>

          <div className="mt-1 flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
            <div className="flex items-center gap-1.5 min-w-0 truncate">
              {teacher.designation ? (
                <span className="truncate">{teacher.designation}</span>
              ) : (
                <span className="font-mono text-[11px] text-[var(--ink-faint)] truncate">
                  {topCourses.join(", ")}
                  {extraCourses > 0 ? ` +${extraCourses}` : ""}
                </span>
              )}
              {teacher.designation && topCourses.length > 0 && (
                <>
                  <span className="hidden sm:inline opacity-35 shrink-0">·</span>
                  <span className="hidden sm:inline font-mono text-[11px] text-[var(--ink-faint)] truncate">
                    {topCourses.join(", ")}
                    {extraCourses > 0 ? ` +${extraCourses}` : ""}
                  </span>
                </>
              )}
            </div>

            {/* Mobile-only 6-day campus presence dots on row 2 right */}
            <div className="sm:hidden flex items-center gap-1 shrink-0">
              {academicDays.map((day) => {
                const hasClass = (teacher.classesByDay[day]?.length || 0) > 0;
                return (
                  <span
                    key={day}
                    className={`w-1.5 h-1.5 rounded-full ${
                      hasClass ? "bg-[var(--accent-primary)]" : "bg-[var(--surface-border)]"
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Desktop Right Column: Live Status or 6-Day Campus Presence Pips */}
      <div className="hidden sm:flex items-center gap-2.5 shrink-0 text-right">
        <div>
          {isInClass && teacher.liveStatus.currentSession ? (
            <>
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--status-live)]">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--status-live)] animate-pulse" />
                <span className="font-mono">{teacher.liveStatus.currentSession.room}</span>
              </div>
              <p className="font-mono tabular-nums text-[10.5px] text-[var(--ink-muted)] mt-0.5">
                {teacher.liveStatus.label.split("· ")[1] || "In class"}
              </p>
            </>
          ) : (
            <>
              <div
                className="flex items-center justify-end gap-1"
                title={`Teaching days: ${academicDays
                  .filter((d) => (teacher.classesByDay[d]?.length || 0) > 0)
                  .map((d) => d.slice(0, 3))
                  .join(", ")}`}
              >
                {academicDays.map((day) => {
                  const hasClass = (teacher.classesByDay[day]?.length || 0) > 0;
                  return (
                    <span
                      key={day}
                      className={`w-1.5 h-1.5 rounded-full transition-colors ${
                        hasClass
                          ? "bg-[var(--accent-primary)]"
                          : "bg-[var(--surface-border)]"
                      }`}
                    />
                  );
                })}
              </div>
              <p className="font-mono tabular-nums text-[11px] text-[var(--ink-muted)] mt-1">
                {teacher.weeklyClasses.length} classes/wk
              </p>
            </>
          )}
        </div>

        <ChevronRightIcon className="w-4 h-4 text-[var(--ink-faint)] group-hover:text-[var(--ink-secondary)] group-hover:translate-x-0.5 transition-all shrink-0" />
      </div>
    </button>
  );
}

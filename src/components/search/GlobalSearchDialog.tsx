"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PublishedRoutine, TeacherProfileRecord } from "@/types/routine";
import { buildCourseDirectory } from "@/lib/routine/courses";
import { buildTeacherDirectory } from "@/lib/routine/teachers";
import { buildRoomDirectory } from "@/lib/routine/rooms";
import { fetchDepartmentTeachers, getCachedTeachers } from "@/lib/routine/loader";
import { normalizeDepartmentCode } from "@/lib/routine/departments";
import ResponsiveSheet from "@/components/ui/ResponsiveSheet";
import {
  BookOpenIcon,
  CalendarIcon,
  ChevronRightIcon,
  DoorOpenIcon,
  SearchIcon,
  UserIcon,
  XIcon,
} from "@/components/ui/Icons";

interface GlobalSearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  routine?: PublishedRoutine | null;
}

interface SearchResultItem {
  id: string;
  category: "Courses" | "Teachers" | "Rooms" | "Navigate";
  title: string;
  subtitle: string;
  badge?: string;
  href: string;
}

export default function GlobalSearchDialog({
  open,
  onOpenChange,
  routine,
}: GlobalSearchDialogProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const [teacherProfiles, setTeacherProfiles] = useState<
    Record<string, TeacherProfileRecord> | null
  >(null);

  const deptCode = normalizeDepartmentCode(routine?.department);

  // Lazily hydrate faculty profiles when search dialog opens
  useEffect(() => {
    if (!open) return;
    let isMounted = true;

    const cached = getCachedTeachers(deptCode);
    Promise.resolve().then(() => {
      if (!isMounted) return;
      if (cached) setTeacherProfiles(cached.teachers);
      setQuery("");
      setActiveIdx(0);
      setTimeout(() => inputRef.current?.focus(), 40);
    });

    fetchDepartmentTeachers(deptCode).then((data) => {
      if (isMounted && data) {
        setTeacherProfiles(data.teachers);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [open, deptCode]);

  const courses = useMemo(
    () => (routine ? buildCourseDirectory(routine) : []),
    [routine]
  );
  const teachers = useMemo(
    () => (routine ? buildTeacherDirectory(routine, teacherProfiles) : []),
    [routine, teacherProfiles]
  );
  const rooms = useMemo(
    () => (routine ? buildRoomDirectory(routine) : []),
    [routine]
  );

  const results = useMemo<SearchResultItem[]>(() => {
    const q = query.trim().toLowerCase();

    if (!q) {
      return [
        {
          id: "nav-timetable",
          category: "Navigate",
          title: "Timetable",
          subtitle: "Your personal weekly class schedule",
          href: "/",
        },
        {
          id: "nav-rooms",
          category: "Navigate",
          title: "Rooms",
          subtitle: `Find free rooms & schedules (${rooms.length} rooms)`,
          href: "/rooms",
        },
        {
          id: "nav-teachers",
          category: "Navigate",
          title: "Teachers",
          subtitle: `Faculty directory & office hours (${teachers.length} faculty)`,
          href: "/teachers",
        },
        {
          id: "nav-courses",
          category: "Navigate",
          title: "Courses",
          subtitle: `All offered sections & retakes (${courses.length} courses)`,
          href: "/courses",
        },
      ];
    }

    const list: SearchResultItem[] = [];

    for (const c of courses) {
      if (c.searchText.includes(q)) {
        list.push({
          id: `course-${c.code}`,
          category: "Courses",
          title: c.title,
          subtitle: `${c.sectionCount} ${c.sectionCount === 1 ? "section" : "sections"} · ${c.teachers.length} teachers`,
          badge: c.displayCode,
          href: `/courses?q=${encodeURIComponent(c.displayCode)}`,
        });
        if (list.filter((i) => i.category === "Courses").length >= 5) break;
      }
    }

    for (const t of teachers) {
      if (t.searchText.includes(q)) {
        list.push({
          id: `teacher-${t.initials}`,
          category: "Teachers",
          title: t.displayName,
          subtitle: t.designation
            ? `${t.designation} · ${t.weeklyClasses.length} classes/wk`
            : `${t.weeklyClasses.length} classes/wk`,
          badge: t.initials,
          href: `/teachers?q=${encodeURIComponent(t.initials)}`,
        });
        if (list.filter((i) => i.category === "Teachers").length >= 5) break;
      }
    }

    for (const r of rooms) {
      if (r.searchText.includes(q)) {
        list.push({
          id: `room-${r.room}`,
          category: "Rooms",
          title: r.room,
          subtitle: `${r.category === "lab" ? "Lab" : "Classroom"} · ${r.totalWeeklyClasses} classes/wk`,
          badge: r.buildingCode,
          href: `/rooms?q=${encodeURIComponent(r.room)}`,
        });
        if (list.filter((i) => i.category === "Rooms").length >= 5) break;
      }
    }

    return list;
  }, [query, courses, teachers, rooms]);

  const safeActiveIdx = Math.min(activeIdx, Math.max(0, results.length - 1));

  const handleSelect = (item: SearchResultItem) => {
    onOpenChange(false);
    router.push(item.href);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((prev) => (results.length > 0 ? (prev + 1) % results.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((prev) =>
        results.length > 0 ? (prev - 1 + results.length) % results.length : 0
      );
    } else if (e.key === "Enter" && results[safeActiveIdx]) {
      e.preventDefault();
      handleSelect(results[safeActiveIdx]);
    }
  };

  const grouped = useMemo(() => {
    const groups: { label: SearchResultItem["category"]; items: { item: SearchResultItem; flatIdx: number }[] }[] = [];
    const map = new Map<SearchResultItem["category"], { item: SearchResultItem; flatIdx: number }[]>();

    results.forEach((item, flatIdx) => {
      const existing = map.get(item.category);
      if (existing) {
        existing.push({ item, flatIdx });
      } else {
        const arr = [{ item, flatIdx }];
        map.set(item.category, arr);
        groups.push({ label: item.category, items: arr });
      }
    });
    return groups;
  }, [results]);

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Quick search"
      maxWidthClass="max-w-lg"
      mobileHeightClass="max-h-[82dvh]"
      desktopHeightClass="max-h-[75vh]"
    >
      {/* Search Input Header */}
      <div className="px-4 py-3 border-b border-[var(--surface-border)] flex items-center gap-2.5 shrink-0">
        <SearchIcon className="w-4 h-4 text-[var(--ink-faint)] shrink-0" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIdx(0);
          }}
          onKeyDown={handleKeyDown}
          placeholder={`Search ${deptCode} courses, teachers, or rooms...`}
          aria-label="Global quick search"
          className="flex-1 bg-transparent text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-faint)] outline-hidden"
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Clear search"
            className="w-6 h-6 rounded-lg flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-elevated)] cursor-pointer"
          >
            <XIcon className="w-3.5 h-3.5" />
          </button>
        ) : (
          <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-md font-mono text-[10px] text-[var(--ink-faint)] bg-[var(--surface-elevated)] border border-[var(--surface-border)]">
            ESC
          </kbd>
        )}
      </div>

      {/* Results Body */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
        {results.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-sm font-medium text-[var(--ink-primary)]">No results found</p>
            <p className="text-xs text-[var(--ink-muted)] mt-1">
              Try a course code (CSE 316), teacher initial (MAIT), or room (KT-515).
            </p>
          </div>
        ) : (
          grouped.map((group) => (
            <div key={group.label} className="space-y-1">
              <div className="px-2.5 py-1 text-[11px] font-medium text-[var(--ink-faint)]">
                {group.label}
              </div>
              {group.items.map(({ item, flatIdx }) => {
                const isActive = flatIdx === safeActiveIdx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setActiveIdx(flatIdx)}
                    onClick={() => handleSelect(item)}
                    className={`w-full px-2.5 py-2 rounded-xl text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      isActive
                        ? "bg-[var(--accent-surface)] text-[var(--ink-primary)]"
                        : "hover:bg-[var(--surface-elevated)] text-[var(--ink-primary)]"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                          isActive
                            ? "bg-[var(--surface-card)] text-[var(--accent-text)]"
                            : "bg-[var(--surface-elevated)] text-[var(--ink-muted)]"
                        }`}
                      >
                        {item.category === "Courses" ? (
                          <BookOpenIcon className="w-3.5 h-3.5" />
                        ) : item.category === "Teachers" ? (
                          <UserIcon className="w-3.5 h-3.5" />
                        ) : item.category === "Rooms" ? (
                          <DoorOpenIcon className="w-3.5 h-3.5" />
                        ) : (
                          <CalendarIcon className="w-3.5 h-3.5" />
                        )}
                      </span>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xs sm:text-[13px] font-medium truncate">
                            {item.title}
                          </span>
                          {item.badge && (
                            <span className="font-mono text-[10.5px] px-1.5 py-0.5 rounded-md bg-[var(--surface-card)] border border-[var(--surface-border)] text-[var(--ink-secondary)] shrink-0">
                              {item.badge}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[var(--ink-muted)] truncate mt-0.5">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>

                    <ChevronRightIcon className="w-3.5 h-3.5 text-[var(--ink-faint)] shrink-0" />
                  </button>
                );
              })}
            </div>
          ))
        )}
      </div>

      {/* Footer Hint */}
      <div className="hidden sm:flex px-4 py-2 border-t border-[var(--surface-border)] bg-[var(--surface-page)]/50 items-center justify-between text-[11px] text-[var(--ink-faint)] shrink-0">
        <span>Use ↑↓ to navigate · Enter to open</span>
        <span className="font-mono">{deptCode} routine</span>
      </div>
    </ResponsiveSheet>
  );
}

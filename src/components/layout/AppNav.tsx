"use client";

import React from "react";
import Link from "next/link";
import {
  BookOpenIcon,
  CalendarIcon,
  DoorOpenIcon,
  RoutineKitMark,
  UserIcon,
} from "@/components/ui/Icons";
import { PublishedRoutine } from "@/types/routine";

export type AppSectionId = "timetable" | "rooms" | "teachers" | "courses";

export interface NavItem {
  id: AppSectionId;
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

/**
 * Central navigation registry — add future sections (Teachers, Courses, etc.) here.
 */
export const APP_NAV_ITEMS: NavItem[] = [
  {
    id: "timetable",
    label: "Timetable",
    href: "/",
    icon: CalendarIcon,
  },
  {
    id: "rooms",
    label: "Rooms",
    href: "/rooms",
    icon: DoorOpenIcon,
  },
  {
    id: "teachers",
    label: "Teachers",
    href: "/teachers",
    icon: UserIcon,
  },
  {
    id: "courses",
    label: "Courses",
    href: "/courses",
    icon: BookOpenIcon,
  },
];

export function DesktopSidebar({
  activeSection,
  routine,
}: {
  activeSection: AppSectionId;
  routine?: PublishedRoutine | null;
}) {
  return (
    <aside
      aria-label="Primary navigation"
      className="hidden md:flex md:flex-col md:items-center md:w-[74px] shrink-0 border-r border-[var(--surface-border)] bg-[var(--surface-card)]/65 backdrop-blur-md sticky top-0 h-screen z-30"
    >
      {/* Compact Brand Mark (aligned to 56px header height) */}
      <div className="h-[56px] w-full border-b border-[var(--surface-border)] flex items-center justify-center shrink-0">
        <Link
          href="/"
          title="RoutineKit"
          aria-label="RoutineKit Home"
          className="outline-hidden focus-visible:ring-2 focus-visible:ring-[var(--brand-focus-ring)] rounded-xl group"
        >
          <div className="transition-transform duration-150 group-hover:scale-105 active:scale-95">
            <RoutineKitMark className="w-8 h-8" />
          </div>
        </Link>
      </div>

      {/* Minimal Airy Icon Rail */}
      <nav className="flex-1 w-full py-4 flex flex-col items-center gap-3 overflow-y-auto">
        {APP_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = item.id === activeSection;

          return (
            <Link
              key={item.id}
              href={item.href}
              title={item.label}
              aria-current={isActive ? "page" : undefined}
              className="group relative w-full flex flex-col items-center justify-center gap-1.5 py-0.5 outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--brand-focus-ring)]"
            >
              {/* Quiet Left Accent Bar */}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-1.5 w-[2.5px] h-6 rounded-r-full bg-[var(--accent-primary)]"
                />
              )}

              {/* Borderless Icon Capsule */}
              <span
                className={`w-10 h-8 rounded-xl flex items-center justify-center transition-all duration-150 ${
                  isActive
                    ? "bg-[var(--accent-surface)] text-[var(--accent-text)]"
                    : "text-[var(--ink-muted)] group-hover:bg-[var(--surface-elevated)] group-hover:text-[var(--ink-primary)]"
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
              </span>

              {/* Calm Micro-Label */}
              <span
                className={`text-[10.5px] leading-none tracking-[-0.01em] transition-colors ${
                  isActive
                    ? "text-[var(--ink-primary)] font-medium"
                    : "text-[var(--ink-muted)] group-hover:text-[var(--ink-primary)] font-normal"
                }`}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* Minimal Version Tag */}
      {routine && (
        <div
          title={`${routine.semester_label || "DIU CSE"} · Routine ${routine.routine_version}`}
          className="py-3 w-full border-t border-[var(--surface-border)] flex items-center justify-center shrink-0"
        >
          <span className="text-[10px] font-mono tabular-nums text-[var(--ink-faint)]">
            {routine.routine_version}
          </span>
        </div>
      )}
    </aside>
  );
}

export function MobileBottomNav({
  activeSection,
}: {
  activeSection: AppSectionId;
}) {
  return (
    <nav
      aria-label="Primary navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[var(--surface-border)] bg-[var(--surface-card)]/86 backdrop-blur-xl pb-safe transform-gpu select-none"
    >
      <div
        className="grid max-w-lg mx-auto h-[56px]"
        style={{
          gridTemplateColumns: `repeat(${APP_NAV_ITEMS.length}, minmax(0, 1fr))`,
        }}
      >
        {APP_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = item.id === activeSection;

          return (
            <Link
              key={item.id}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className="group flex flex-col items-center justify-center gap-0.5 transition-transform active:scale-92 outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--brand-focus-ring)]"
            >
              <span
                className={`w-11 h-6.5 rounded-full flex items-center justify-center transition-colors duration-150 ${
                  isActive
                    ? "bg-[var(--accent-surface)] text-[var(--accent-text)]"
                    : "text-[var(--ink-muted)] group-hover:text-[var(--ink-primary)]"
                }`}
              >
                <Icon className="w-[17px] h-[17px] shrink-0" />
              </span>
              <span
                className={`text-[10px] leading-none transition-colors ${
                  isActive
                    ? "text-[var(--ink-primary)] font-semibold"
                    : "text-[var(--ink-muted)] font-medium"
                }`}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

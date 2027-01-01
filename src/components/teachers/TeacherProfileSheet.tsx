"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { DayOfWeek } from "@/types/routine";
import { TeacherClassSession, TeacherRecord } from "@/lib/routine/teachers";
import { formatTimeSlot12, timeToMinutes } from "@/lib/routine/calendarLayout";
import { formatDurationCompact } from "@/lib/routine/rooms";
import { getCourseColor } from "@/lib/routine/colors";
import ResponsiveSheet from "@/components/ui/ResponsiveSheet";
import TeacherAvatar from "@/components/teachers/TeacherAvatar";
import {
  ExternalLinkIcon,
  MailIcon,
  MapPinIcon,
  XIcon,
} from "@/components/ui/Icons";

interface TeacherProfileSheetProps {
  teacher: TeacherRecord | null;
  academicDays: DayOfWeek[];
  isOpen: boolean;
  onClose: () => void;
}

export default function TeacherProfileSheet({
  teacher,
  academicDays,
  isOpen,
  onClose,
}: TeacherProfileSheetProps) {
  const [selectedDay, setSelectedDay] = useState<"ALL" | DayOfWeek>("ALL");

  const visibleDays = useMemo(() => {
    if (!teacher) return [];
    if (selectedDay !== "ALL") return [selectedDay];
    return academicDays.filter((d) => (teacher.classesByDay[d]?.length || 0) > 0);
  }, [teacher, academicDays, selectedDay]);

  if (!teacher) return null;

  return (
    <ResponsiveSheet
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={`${teacher.displayName} schedule`}
      maxWidthClass="max-w-lg"
      mobileHeightClass="max-h-[90dvh]"
      desktopHeightClass="max-h-[86vh]"
    >
      {/* Left-Aligned Swiss Editorial Header */}
      <div className="px-5 pt-3.5 sm:pt-5 pb-4 border-b border-[var(--surface-border)] shrink-0">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3.5 min-w-0">
            <TeacherAvatar
              key={teacher.photoUrl || teacher.initials}
              photoUrl={teacher.photoUrl}
              initials={teacher.avatarInitials}
              name={teacher.displayName}
              size="lg"
            />

            <div className="min-w-0 pt-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-[15.5px] sm:text-base font-semibold text-[var(--ink-primary)] tracking-tight leading-snug">
                  {teacher.displayName}
                </h2>
                <span className="px-1.5 py-0.5 rounded-md font-mono text-[10.5px] font-medium bg-[var(--surface-elevated)] text-[var(--ink-secondary)] border border-[var(--surface-border)]">
                  {teacher.initials}
                </span>
              </div>

              <p className="text-xs text-[var(--ink-muted)] mt-0.5 leading-snug">
                {teacher.designation
                  ? `${teacher.designation} · ${teacher.department}`
                  : teacher.department}
              </p>

              {/* Inline Metadata & Quiet Links */}
              <div className="mt-2 flex items-center gap-2 flex-wrap text-[11.5px]">
                {teacher.officeRoom && (
                  <span className="inline-flex items-center gap-1 font-mono text-[var(--ink-secondary)]">
                    <MapPinIcon className="w-3.5 h-3.5 text-[var(--ink-muted)] shrink-0" />
                    {teacher.officeRoom}
                  </span>
                )}
                {teacher.email && (
                  <a
                    href={`mailto:${teacher.email}`}
                    className="inline-flex items-center gap-1 text-[var(--accent-text)] hover:underline truncate max-w-[230px]"
                  >
                    <MailIcon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{teacher.email}</span>
                  </a>
                )}
                {teacher.profileUrl && (
                  <a
                    href={teacher.profileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors"
                  >
                    <span>DIU Portal</span>
                    <ExternalLinkIcon className="w-3 h-3 shrink-0" />
                  </a>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close teacher profile"
            className="w-8 h-8 rounded-xl flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer shrink-0"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        {/* Live Status Strip */}
        {teacher.liveStatus.kind === "in-class" && teacher.liveStatus.currentSession && (
          <div className="mt-3 px-3 py-2 rounded-xl bg-[var(--status-live-surface)] border border-[var(--status-live-border)] flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-2 text-[var(--status-live)] font-medium min-w-0">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--status-live)] animate-pulse shrink-0" />
              <span className="truncate">
                Teaching now in {teacher.liveStatus.currentSession.room}
              </span>
            </span>
            <span className="font-mono tabular-nums text-[11px] text-[var(--status-live)] shrink-0">
              until {formatTimeSlot12(teacher.liveStatus.currentSession.endTime)}
            </span>
          </div>
        )}
      </div>

      {/* Signature Architectural Day Filter Ribbon */}
      <div className="px-5 pt-2.5 pb-2 border-b border-[var(--surface-border)] bg-[var(--surface-page)]/45 shrink-0">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setSelectedDay("ALL")}
            className={`h-7 px-2.5 rounded-lg text-xs transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
              selectedDay === "ALL"
                ? "bg-[var(--surface-card)] text-[var(--ink-primary)] font-semibold border border-[var(--surface-border)] shadow-xs"
                : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)] font-medium border border-transparent"
            }`}
          >
            <span>All</span>
            <span className="font-mono tabular-nums text-[10.5px] opacity-65">
              {teacher.weeklyClasses.length}
            </span>
          </button>

          {academicDays.map((day) => {
            const count = teacher.classesByDay[day]?.length || 0;
            const active = selectedDay === day;
            return (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(day)}
                className={`h-7 px-2.5 rounded-lg text-xs transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                  active
                    ? "bg-[var(--surface-card)] text-[var(--ink-primary)] font-semibold border border-[var(--surface-border)] shadow-xs"
                    : count > 0
                    ? "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] font-medium border border-transparent"
                    : "text-[var(--ink-faint)] hover:text-[var(--ink-muted)] border border-transparent"
                }`}
              >
                <span>{day.slice(0, 3)}</span>
                {count > 0 && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      active ? "bg-[var(--accent-primary)]" : "bg-[var(--ink-faint)]/60"
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Split-Column Schedule Body with Free-Gap Connectors */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
        {visibleDays.length === 0 ||
        (selectedDay !== "ALL" && (teacher.classesByDay[selectedDay]?.length || 0) === 0) ? (
          <div className="py-10 text-center">
            <p className="text-sm font-medium text-[var(--ink-primary)]">
              No classes on {selectedDay === "ALL" ? "this routine" : selectedDay}
            </p>
            <p className="text-xs text-[var(--ink-muted)] mt-1">
              No scheduled sessions found for {teacher.initials}.
            </p>
          </div>
        ) : (
          visibleDays.map((day) => {
            const sessions = teacher.classesByDay[day] || [];
            return (
              <div key={day} className="space-y-1.5">
                <div className="flex items-center justify-between px-0.5 pb-0.5">
                  <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                    {day}
                  </span>
                  <span className="font-mono tabular-nums text-[11px] text-[var(--ink-faint)]">
                    {sessions.length} {sessions.length === 1 ? "class" : "classes"}
                  </span>
                </div>

                {sessions.map((session, idx) => {
                  const prev = idx > 0 ? sessions[idx - 1] : null;
                  const gapMinutes = prev
                    ? timeToMinutes(session.startTime) - timeToMinutes(prev.endTime)
                    : 0;

                  return (
                    <React.Fragment key={session.id}>
                      {/* Quiet Free-Gap Connector (helps students spot counseling windows) */}
                      {gapMinutes >= 30 && prev && (
                        <div className="px-3 py-1 text-[11px] text-[var(--ink-faint)] font-mono tabular-nums flex items-center gap-2">
                          <span className="w-1 h-1 rounded-full bg-[var(--status-live)]/70" />
                          <span>
                            {formatDurationCompact(gapMinutes)} free gap ·{" "}
                            {formatTimeSlot12(prev.endTime)} – {formatTimeSlot12(session.startTime)}
                          </span>
                        </div>
                      )}

                      <TeacherSessionRow session={session} onNavigate={onClose} />
                    </React.Fragment>
                  );
                })}
              </div>
            );
          })
        )}
      </div>

      {/* Quiet Footer */}
      <div className="px-5 py-2.5 border-t border-[var(--surface-border)] bg-[var(--surface-page)]/50 pb-safe shrink-0">
        <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed">
          Weekly schedule derived from the official DIU routine PDF.
        </p>
      </div>
    </ResponsiveSheet>
  );
}

function TeacherSessionRow({
  session,
  onNavigate,
}: {
  session: TeacherClassSession;
  onNavigate: () => void;
}) {
  const courseColor = getCourseColor(session.courseCode);

  return (
    <div className="relative rounded-xl border border-[var(--surface-border)] bg-[var(--surface-card)] pl-4 pr-3.5 py-2.5 overflow-hidden flex items-center justify-between gap-3">
      <span
        aria-hidden="true"
        className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full"
        style={{ backgroundColor: courseColor.rail }}
      />

      <div className="min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-mono tabular-nums text-[11.5px] text-[var(--ink-muted)]">
            {formatTimeSlot12(session.startTime)} – {formatTimeSlot12(session.endTime)}
          </span>
          {session.classType === "lab" && (
            <span className="px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-[var(--surface-elevated)] text-[var(--ink-secondary)]">
              Lab
            </span>
          )}
        </div>

        <p className="text-[13px] font-medium text-[var(--ink-primary)] leading-snug mt-0.5">
          {session.courseTitle}
        </p>

        <div className="mt-0.5 flex items-center gap-1.5 flex-wrap text-[11.5px] text-[var(--ink-muted)]">
          <Link
            href={`/courses?q=${encodeURIComponent(session.courseCode)}`}
            onClick={onNavigate}
            title={`Browse all ${session.courseCode} sections`}
            className="font-mono hover:text-[var(--accent-text)] hover:underline transition-colors"
          >
            {session.courseCode}
          </Link>
          {session.sections.length > 0 && (
            <>
              <span className="opacity-40">·</span>
              <span className="font-mono text-[var(--ink-secondary)]">
                {session.sections.join(", ")}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="text-right shrink-0">
        {session.room && session.room !== "TBA" ? (
          <Link
            href={`/rooms?q=${encodeURIComponent(session.room)}`}
            onClick={onNavigate}
            title={`View room ${session.room} schedule`}
            className="font-mono tabular-nums text-xs font-medium text-[var(--ink-primary)] hover:text-[var(--accent-text)] hover:underline transition-colors"
          >
            {session.room}
          </Link>
        ) : (
          <span className="font-mono tabular-nums text-xs font-medium text-[var(--ink-primary)]">
            TBA
          </span>
        )}
      </div>
    </div>
  );
}

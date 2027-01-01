"use client";

import React, { useState, useMemo, useEffect } from "react";
import dynamic from "next/dynamic";
import { motion, AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { ScheduleItem, ClassCustomOverride, CustomClassMeeting, DayOfWeek, CohortBreakdown } from "@/types/routine";
import DayAgendaView from "./DayAgendaView";
import DayTimeGridView from "./DayTimeGridView";
import ThreeDayGridView from "./ThreeDayGridView";
import WeekGridView from "./WeekGridView";

const ClassDetailModal = dynamic(() => import("./ClassDetailModal"), { ssr: false });
import TimetableHero, { TimetableViewMode } from "./TimetableHero";
import {
  getDhakaNow,
  getSaturdayOfWeek,
  ALL_DAYS,
} from "@/lib/routine/calendarLayout";
import { TRANSITIONS } from "@/lib/ui/transitions";

interface TimetableShellProps {
  items: ScheduleItem[];
  cohortLabel?: string;
  cohortBreakdown?: CohortBreakdown;
  onOpenSetup?: () => void;
  onSaveOverride?: (classId: string, override: ClassCustomOverride) => void;
  onResetOverride?: (classId: string) => void;
  onSaveCourseSchedule?: (courseCode: string, meetings: CustomClassMeeting[]) => void;
  onResetCourseSchedule?: (courseCode: string) => void;
}

export type { TimetableViewMode };

export default function TimetableShell({
  items,
  cohortLabel,
  cohortBreakdown,
  onOpenSetup,
  onSaveOverride,
  onResetOverride,
  onSaveCourseSchedule,
  onResetCourseSchedule,
}: TimetableShellProps) {
  // Unified view mode: "agenda" (default), "day", "three-day", or "week"
  const [viewMode, setViewMode] = useState<TimetableViewMode>("agenda");

  // Restore user's preferred timetable view after hydration
  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled || typeof window === "undefined") return;
      const saved = localStorage.getItem("routinekit_view_mode");
      if (saved === "agenda" || saved === "day" || saved === "three-day" || saved === "week") {
        setViewMode(saved);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleChangeViewMode = (mode: TimetableViewMode) => {
    setViewMode(mode);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("routinekit_view_mode", mode);
      } catch {
        // Ignore storage errors
      }
    }
    if (mode === "three-day") {
      setSelectedDate(getDhakaNow());
    }
  };

  // Selected date for calendar-style views
  const [selectedDate, setSelectedDate] = useState<Date>(() => {
    const now = getDhakaNow();
    if (now.getDay() === 5) {
      return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    }
    return now;
  });
  const [selectedClass, setSelectedClass] = useState<ScheduleItem | null>(null);

  const todayDhaka = useMemo(() => getDhakaNow(), []);

  const selectedDayName = useMemo(() => {
    const dayStr = new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      timeZone: "Asia/Dhaka",
    }).format(selectedDate) as DayOfWeek;
    return ALL_DAYS.includes(dayStr) ? dayStr : "Saturday";
  }, [selectedDate]);

  const isSelectedToday = useMemo(() => {
    return (
      selectedDate.getFullYear() === todayDhaka.getFullYear() &&
      selectedDate.getMonth() === todayDhaka.getMonth() &&
      selectedDate.getDate() === todayDhaka.getDate()
    );
  }, [selectedDate, todayDhaka]);

  const isCurrentWindow = useMemo(() => {
    if (viewMode === "three-day" || viewMode === "day") {
      return isSelectedToday;
    }
    const todaySat = getSaturdayOfWeek(todayDhaka);
    const selSat = getSaturdayOfWeek(selectedDate);
    return (
      todaySat.getFullYear() === selSat.getFullYear() &&
      todaySat.getMonth() === selSat.getMonth() &&
      todaySat.getDate() === selSat.getDate()
    );
  }, [viewMode, isSelectedToday, selectedDate, todayDhaka]);

  const handlePrev = () => {
    setSelectedDate((prev) => {
      const copy = new Date(prev);
      if (viewMode === "day") {
        copy.setDate(copy.getDate() - 1);
      } else if (viewMode === "three-day") {
        copy.setDate(copy.getDate() - 3);
      } else {
        copy.setDate(copy.getDate() - 7);
      }
      return copy;
    });
  };

  const handleNext = () => {
    setSelectedDate((prev) => {
      const copy = new Date(prev);
      if (viewMode === "day") {
        copy.setDate(copy.getDate() + 1);
      } else if (viewMode === "three-day") {
        copy.setDate(copy.getDate() + 3);
      } else {
        copy.setDate(copy.getDate() + 7);
      }
      return copy;
    });
  };

  const handlePrevWeek = () => {
    setSelectedDate((prev) => {
      const copy = new Date(prev);
      copy.setDate(copy.getDate() - 7);
      return copy;
    });
  };

  const handleNextWeek = () => {
    setSelectedDate((prev) => {
      const copy = new Date(prev);
      copy.setDate(copy.getDate() + 7);
      return copy;
    });
  };

  const handleToday = () => {
    setSelectedDate(getDhakaNow());
  };

  // Global keyboard shortcuts for timetable navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      if ((e.shiftKey || e.altKey) && e.key === "ArrowLeft") {
        e.preventDefault();
        handlePrevWeek();
      } else if ((e.shiftKey || e.altKey) && e.key === "ArrowRight") {
        e.preventDefault();
        handleNextWeek();
      } else if ((e.key === "t" || e.key === "T") && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        handleToday();
      } else if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.key === "1") {
          e.preventDefault();
          handleChangeViewMode("agenda");
        } else if (e.key === "2") {
          e.preventDefault();
          handleChangeViewMode("day");
        } else if (e.key === "3") {
          e.preventDefault();
          handleChangeViewMode("three-day");
        } else if (e.key === "4") {
          e.preventDefault();
          handleChangeViewMode("week");
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleSaveOverride = (classId: string, override: ClassCustomOverride) => {
    if (onSaveOverride) {
      onSaveOverride(classId, override);
    }
    setSelectedClass(null);
    toast.success("Saved class changes");
  };

  const handleSaveCourseSchedule = (
    courseCode: string,
    meetings: CustomClassMeeting[]
  ) => {
    if (onSaveCourseSchedule) {
      onSaveCourseSchedule(courseCode, meetings);
    }
    setSelectedClass(null);

    if (meetings.length > 0) {
      const firstMeeting = meetings[0];
      const targetDay = firstMeeting.day;
      const dayOffsetMap: Record<DayOfWeek, number> = {
        Saturday: 0,
        Sunday: 1,
        Monday: 2,
        Tuesday: 3,
        Wednesday: 4,
        Thursday: 5,
        Friday: 6,
      };
      const sat = getSaturdayOfWeek(selectedDate);
      const newDate = new Date(
        sat.getFullYear(),
        sat.getMonth(),
        sat.getDate() + (dayOffsetMap[targetDay] ?? 0)
      );
      setSelectedDate(newDate);

      const summary = meetings
        .map((m) => `${m.day.slice(0, 3)} ${m.startTime}`)
        .join(", ");
      toast.success(`Saved custom schedule for ${courseCode} (${summary})`);
    }
  };

  const handleResetCourseSchedule = (courseCode: string) => {
    if (onResetCourseSchedule) {
      onResetCourseSchedule(courseCode);
    }
    setSelectedClass(null);
    toast.info(`Reverted ${courseCode} to official routine`);
  };

  const handleResetOverride = (classId: string) => {
    if (onResetOverride) {
      onResetOverride(classId);
    }
    setSelectedClass(null);
    toast.info("Reverted class to official routine");
  };

  // Clean Segmented View Switcher (Right-Aligned on Single Row across Mobile & Desktop)
  const viewSwitcher = (
    <div className="shrink-0">
      <div className="inline-flex items-center p-0.5 bg-[var(--surface-elevated)] border border-[var(--surface-border)] rounded-xl">
        {(
          [
            { id: "agenda", label: "Agenda", mobileLabel: "Agenda" },
            { id: "day", label: "Day", mobileLabel: "Day" },
            { id: "three-day", label: "3 Days", mobileLabel: "3D" },
            { id: "week", label: "Week", mobileLabel: "Wk" },
          ] as const
        ).map((tab) => {
          const isActive = viewMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleChangeViewMode(tab.id)}
              className={`relative px-2 sm:px-3 py-1 text-[11px] sm:text-xs font-sans rounded-[10px] transition-colors cursor-pointer select-none outline-hidden focus-visible:ring-2 focus-visible:ring-[var(--brand-focus-ring)] ${
                isActive
                  ? "text-[var(--ink-primary)] font-medium"
                  : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)] font-normal"
              }`}
            >
              {isActive && (
                <motion.div
                  layoutId="activeViewTabPill"
                  className="absolute inset-0 rounded-[10px] bg-[var(--surface-card)] shadow-2xs border border-[var(--surface-border)]/60 z-0"
                  transition={TRANSITIONS.spring}
                />
              )}
              <span className="relative z-10 sm:hidden">{tab.mobileLabel}</span>
              <span className="relative z-10 hidden sm:inline">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  const isAgendaMode = viewMode === "agenda";

  return (
    <div
      className={`space-y-2.5 sm:space-y-5 transition-[max-width] duration-200 ${
        isAgendaMode ? "max-w-3xl mx-auto" : "w-full"
      }`}
    >
      {/* Small Cohesive Timetable Hero Section */}
      <TimetableHero
        cohort={
          cohortBreakdown || {
            baseLabel: cohortLabel || "Class Timetable",
            mode: "batch-section",
            retakeCount: 0,
            othersCount: 0,
            customCount: 0,
            conflictCount: 0,
            totalCoursesCount: items ? new Set(items.map((i) => i.courseCode)).size : 0,
            classesPerWeek: items?.length || 0,
          }
        }
        items={items}
        onOpenSetup={onOpenSetup}
        viewMode={viewMode}
        selectedDate={selectedDate}
        isCurrentWeek={isCurrentWindow}
        onReturnToCurrentWeek={handleToday}
        viewSwitcher={viewSwitcher}
        onPrev={handlePrev}
        onNext={handleNext}
        onToday={handleToday}
      />

      {/* Render Selected View with Silky Smooth Cross-fade Animation */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={viewMode}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={TRANSITIONS.snappy}
        >
          {viewMode === "agenda" && (
            <DayAgendaView
              items={items}
              selectedDate={selectedDate}
              onSelectClass={setSelectedClass}
              initialDay={selectedDayName}
              onSelectDay={(day) => {
                const dayOffsetMap: Record<DayOfWeek, number> = {
                  Saturday: 0,
                  Sunday: 1,
                  Monday: 2,
                  Tuesday: 3,
                  Wednesday: 4,
                  Thursday: 5,
                  Friday: 6,
                };
                const sat = getSaturdayOfWeek(selectedDate);
                const newDate = new Date(
                  sat.getFullYear(),
                  sat.getMonth(),
                  sat.getDate() + (dayOffsetMap[day] ?? 0)
                );
                setSelectedDate(newDate);
              }}
              onPrevWeek={handlePrevWeek}
              onNextWeek={handleNextWeek}
              onToday={handleToday}
              isCurrentWeek={isCurrentWindow}
              onOpenSetup={onOpenSetup}
            />
          )}

          {viewMode === "day" && (
            <DayTimeGridView
              items={items}
              selectedDate={selectedDate}
              onSelectClass={setSelectedClass}
              onNavigateDate={(date) => setSelectedDate(date)}
            />
          )}

          {viewMode === "three-day" && (
            <ThreeDayGridView
              items={items}
              selectedDate={selectedDate}
              onSelectClass={setSelectedClass}
              onSelectDate={(date) => {
                setSelectedDate(date);
                setViewMode("day");
              }}
            />
          )}

          {viewMode === "week" && (
            <WeekGridView
              items={items}
              selectedDate={selectedDate}
              onSelectClass={setSelectedClass}
              onSelectDate={(date) => {
                setSelectedDate(date);
                setViewMode("day");
              }}
            />
          )}
        </motion.div>
      </AnimatePresence>

      {/* Class Inspector Modal */}
      {selectedClass && (
        <ClassDetailModal
          item={selectedClass}
          allItems={items}
          onClose={() => setSelectedClass(null)}
          onSaveOverride={handleSaveOverride}
          onResetOverride={handleResetOverride}
          onSaveCourseSchedule={handleSaveCourseSchedule}
          onResetCourseSchedule={handleResetCourseSchedule}
        />
      )}
    </div>
  );
}

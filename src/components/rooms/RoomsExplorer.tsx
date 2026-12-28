"use client";

import React, { useEffect, useMemo, useState } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { DayOfWeek, PublishedRoutine } from "@/types/routine";
import {
  RoomCategory,
  RoomInfo,
  RoomSlotStatus,
  buildRoomDirectory,
  getBuildingFilters,
  getCurrentDhakaSlotContext,
  getRoomAvailabilityForSlot,
  getSlotTimingState,
} from "@/lib/routine/rooms";
import {
  COMING_SOON_DEPARTMENTS,
  DepartmentCode,
  SUPPORTED_DEPARTMENTS,
  getDepartmentMeta,
} from "@/lib/routine/departments";
import { formatTimeSlot12 } from "@/lib/routine/calendarLayout";
import { formatBatchSectionBadge, formatCourseCode } from "@/lib/routine/schedule";
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ClockIcon,
  SearchIcon,
  XIcon,
} from "@/components/ui/Icons";
import RoomDetailSheet from "@/components/rooms/RoomDetailSheet";

type StatusFilter = "free" | "all" | "occupied";
type TypeFilter = "all" | RoomCategory;

interface RoomsExplorerProps {
  routine: PublishedRoutine;
  department: DepartmentCode;
  onDepartmentChange: (dept: DepartmentCode) => void;
}

export default function RoomsExplorer({
  routine,
  department,
  onDepartmentChange,
}: RoomsExplorerProps) {
  const deptMeta = useMemo(() => getDepartmentMeta(department), [department]);
  const [nowTick, setNowTick] = useState(0);

  // Refresh live Dhaka time indicator once a minute
  useEffect(() => {
    const id = setInterval(() => setNowTick((t) => t + 1), 60_000);
    return () => clearInterval(id);
  }, []);

  const dhakaCtx = useMemo(() => {
    void nowTick;
    return getCurrentDhakaSlotContext(undefined, department);
  }, [nowTick, department]);

  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(() => dhakaCtx.defaultDay);
  const [selectedSlotId, setSelectedSlotId] = useState<string>(() => dhakaCtx.defaultSlotId);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("free");
  const [buildingFilter, setBuildingFilter] = useState<string>("ALL");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [searchQuery, setSearchQuery] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    return new URLSearchParams(window.location.search).get("q") || "";
  });
  const [selectedRoom, setSelectedRoom] = useState<RoomInfo | null>(null);

  const selectedSlot = useMemo(
    () => deptMeta.slots.find((s) => s.id === selectedSlotId) || deptMeta.slots[0],
    [deptMeta.slots, selectedSlotId]
  );

  const directory = useMemo(() => buildRoomDirectory(routine), [routine]);
  const buildings = useMemo(() => getBuildingFilters(directory), [directory]);

  // Evaluate availability for all rooms in the selected day + slot
  const allStatuses = useMemo(
    () =>
      directory.map((room) =>
        getRoomAvailabilityForSlot(room, selectedDay, selectedSlot, deptMeta.dayEndTime)
      ),
    [directory, selectedDay, selectedSlot, deptMeta.dayEndTime]
  );

  // Apply building + type + search filters first so status counts reflect active scope
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const scopedStatuses = useMemo(() => {
    return allStatuses.filter((entry) => {
      if (buildingFilter !== "ALL" && entry.room.buildingCode !== buildingFilter) {
        return false;
      }
      if (typeFilter !== "all" && entry.room.category !== typeFilter) {
        return false;
      }
      if (normalizedQuery) {
        const cls = entry.currentClass;
        const classMatch = cls
          ? `${cls.courseCode} ${cls.instructor} ${cls.batch} ${cls.section}`
              .toLowerCase()
              .includes(normalizedQuery)
          : false;
        if (!entry.room.searchText.includes(normalizedQuery) && !classMatch) {
          return false;
        }
      }
      return true;
    });
  }, [allStatuses, buildingFilter, typeFilter, normalizedQuery]);

  const counts = useMemo(() => {
    let free = 0;
    let occupied = 0;
    for (const entry of scopedStatuses) {
      if (entry.isFree) free++;
      else occupied++;
    }
    return { free, occupied, all: scopedStatuses.length };
  }, [scopedStatuses]);

  // When searching for a specific room, show all matching rooms if the active status filter
  // would otherwise hide the exact room the student typed (e.g. searching "515" while on "Free").
  const isSearchAutoExpanded =
    normalizedQuery.length > 0 &&
    statusFilter !== "all" &&
    ((statusFilter === "free" && counts.free === 0 && counts.occupied > 0) ||
      (statusFilter === "occupied" && counts.occupied === 0 && counts.free > 0));

  const visibleStatuses = useMemo(() => {
    if (isSearchAutoExpanded || statusFilter === "all") {
      return scopedStatuses;
    }
    return scopedStatuses.filter((entry) =>
      statusFilter === "free" ? entry.isFree : !entry.isFree
    );
  }, [scopedStatuses, statusFilter, isSearchAutoExpanded]);

  const timingState = getSlotTimingState(selectedDay, selectedSlot, dhakaCtx);
  const canJumpToLive =
    dhakaCtx.activeSlotId !== null &&
    (selectedDay !== dhakaCtx.todayDay || selectedSlotId !== dhakaCtx.activeSlotId);

  const handleJumpToLive = () => {
    if (!dhakaCtx.activeSlotId) return;
    setSelectedDay(dhakaCtx.todayDay);
    setSelectedSlotId(dhakaCtx.activeSlotId);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-3.5 sm:space-y-4">
      {/* Top Header Row */}
      <div className="flex items-end justify-between gap-3 pt-0.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-lg sm:text-xl font-semibold text-[var(--ink-primary)] tracking-tight">
              Rooms
            </h1>
            {timingState === "live" && (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--status-live-surface)] text-[var(--status-live)] border border-[var(--status-live-border)]">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--status-live)] animate-pulse" />
                Live
              </span>
            )}
          </div>
          <p className="text-xs text-[var(--ink-muted)] mt-0.5">
            {selectedDay} · {selectedSlot.rangeLabel}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {canJumpToLive && (
            <button
              type="button"
              onClick={handleJumpToLive}
              className="h-8 px-2.5 rounded-xl text-xs font-medium bg-[var(--accent-surface)] text-[var(--accent-text)] border border-[var(--accent-border)] hover:opacity-90 transition-opacity cursor-pointer active:scale-95"
            >
              Now
            </button>
          )}

          {/* Clean Department Dropdown (scales to future DIU departments) */}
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

          <div className="hidden sm:flex items-center gap-1.5 text-xs font-mono tabular-nums text-[var(--ink-muted)] bg-[var(--surface-card)] border border-[var(--surface-border)] rounded-xl h-8 px-2.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--status-live)]" />
            <span className="text-[var(--ink-primary)] font-medium">{counts.free}</span>
            <span>free</span>
            <span className="opacity-35">·</span>
            <span>{counts.occupied} in use</span>
          </div>
        </div>
      </div>

      {/* Unified Sticky Control Deck: Search + Day Ribbon + Time Slot Strip */}
      <div className="space-y-2.5">
        {/* Instant Room Search */}
        <div className="relative">
          <SearchIcon className="w-4 h-4 text-[var(--ink-faint)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search room, building, or lab (e.g. 515)..."
            aria-label="Search rooms"
            className="w-full h-10 pl-10 pr-9 rounded-xl bg-[var(--surface-card)] border border-[var(--surface-border)] text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-faint)] outline-hidden focus:border-[var(--accent-primary)] focus:ring-2 focus:ring-[var(--brand-focus-ring)] transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear room search"
              className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-elevated)] absolute right-1.5 top-1/2 -translate-y-1/2 transition-colors cursor-pointer"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Architectural Day Ribbon */}
        <div className="border-b border-[var(--surface-border)]">
          <div
            className="grid"
            style={{
              gridTemplateColumns: `repeat(${deptMeta.academicDays.length}, minmax(0, 1fr))`,
            }}
            role="tablist"
            aria-label="Select academic day"
          >
            {deptMeta.academicDays.map((day) => {
              const isSelected = day === selectedDay;
              const isToday = day === dhakaCtx.todayDay;
              return (
                <button
                  key={day}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedDay(day)}
                  className={`relative py-2 text-center text-xs sm:text-[13px] transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-[var(--brand-focus-ring)] ${
                    isSelected
                      ? "text-[var(--ink-primary)] font-semibold"
                      : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)] font-medium"
                  }`}
                >
                  <span className="inline-flex items-center justify-center gap-1">
                    <span>{day.slice(0, 3)}</span>
                    {isToday && (
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)]"
                        title="Today"
                      />
                    )}
                  </span>
                  {isSelected && (
                    <span className="absolute bottom-0 inset-x-2 sm:inset-x-4 h-[2px] rounded-full bg-[var(--accent-primary)]" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* 1-Tap Time Slot Strip */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-fade-right pr-5 pb-0.5"
          role="radiogroup"
          aria-label="Select time slot"
        >
          {deptMeta.slots.map((slot) => {
            const isSelected = slot.id === selectedSlotId;
            const slotState = getSlotTimingState(selectedDay, slot, dhakaCtx);
            const isLiveSlot = slotState === "live";
            const isPastSlot = slotState === "past";

            return (
              <button
                key={slot.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                title={slot.rangeLabel}
                onClick={() => setSelectedSlotId(slot.id)}
                className={`h-8 px-2.5 sm:px-3 rounded-xl font-mono tabular-nums text-xs transition-all cursor-pointer shrink-0 flex items-center gap-1.5 border outline-hidden focus-visible:ring-2 focus-visible:ring-[var(--brand-focus-ring)] active:scale-95 ${
                  isSelected
                    ? "bg-[var(--accent-primary)] text-white dark:text-[#071A17] border-[var(--accent-primary)] font-semibold shadow-xs"
                    : isPastSlot
                    ? "bg-[var(--surface-card)]/60 text-[var(--ink-faint)] border-[var(--surface-border)] hover:text-[var(--ink-secondary)]"
                    : "bg-[var(--surface-card)] text-[var(--ink-secondary)] border-[var(--surface-border)] hover:border-[var(--brand-border)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {isLiveSlot && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full animate-pulse ${
                      isSelected ? "bg-white dark:bg-[#071A17]" : "bg-[var(--status-live)]"
                    }`}
                  />
                )}
                <span>{slot.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Compact Filter Row: Status + Building + Room Type */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          {/* Status Segmented Control */}
          <div className="inline-flex items-center p-0.5 rounded-xl bg-[var(--surface-elevated)] border border-[var(--surface-border)]">
            {(
              [
                { id: "free", label: "Free", count: counts.free },
                { id: "all", label: "All", count: counts.all },
                { id: "occupied", label: "In use", count: counts.occupied },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.id && !isSearchAutoExpanded;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`h-7 px-2.5 rounded-[9px] text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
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

          {/* Building & Category Filters */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-fade-right pr-5 max-w-full">
            <button
              type="button"
              onClick={() => setBuildingFilter("ALL")}
              className={`h-7 px-2.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer shrink-0 ${
                buildingFilter === "ALL"
                  ? "bg-[var(--accent-surface)] text-[var(--accent-text)] border-[var(--accent-border)]"
                  : "bg-[var(--surface-card)] text-[var(--ink-muted)] border-[var(--surface-border)] hover:text-[var(--ink-primary)]"
              }`}
            >
              All buildings
            </button>

            {buildings.map((b) => (
              <button
                key={b.code}
                type="button"
                title={b.label}
                onClick={() =>
                  setBuildingFilter((prev) => (prev === b.code ? "ALL" : b.code))
                }
                className={`h-7 px-2.5 rounded-lg font-mono text-xs font-medium border transition-colors cursor-pointer shrink-0 ${
                  buildingFilter === b.code
                    ? "bg-[var(--accent-surface)] text-[var(--accent-text)] border-[var(--accent-border)]"
                    : "bg-[var(--surface-card)] text-[var(--ink-muted)] border-[var(--surface-border)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {b.code}
              </button>
            ))}

            <span className="h-4 w-px bg-[var(--surface-border)] mx-0.5 shrink-0" aria-hidden="true" />

            {(
              [
                { id: "classroom", label: "Rooms" },
                { id: "lab", label: "Labs" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTypeFilter((prev) => (prev === t.id ? "all" : t.id))}
                className={`h-7 px-2.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer shrink-0 ${
                  typeFilter === t.id
                    ? "bg-[var(--accent-surface)] text-[var(--accent-text)] border-[var(--accent-border)]"
                    : "bg-[var(--surface-card)] text-[var(--ink-muted)] border-[var(--surface-border)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Quiet Single-Line Contextual Banner (instead of repeating on every card) */}
      {timingState === "past" && (
        <div className="px-3.5 py-2 rounded-xl bg-[var(--surface-elevated)]/70 border border-[var(--surface-border)] text-xs text-[var(--ink-muted)] flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5">
            <ClockIcon className="w-3.5 h-3.5 shrink-0 opacity-75" />
            This time slot has already ended today.
          </span>
          {canJumpToLive && (
            <button
              type="button"
              onClick={handleJumpToLive}
              className="font-medium text-[var(--accent-text)] hover:underline cursor-pointer shrink-0"
            >
              Jump to live
            </button>
          )}
        </div>
      )}

      {isSearchAutoExpanded && (
        <div className="px-3.5 py-2 rounded-xl bg-[var(--accent-surface)] border border-[var(--accent-border)] text-xs text-[var(--accent-text)]">
          Showing matching rooms across all statuses for{" "}
          <span className="font-mono font-medium">&ldquo;{searchQuery.trim()}&rdquo;</span>.
        </div>
      )}

      {/* Room List */}
      {visibleStatuses.length === 0 ? (
        <div className="rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] px-6 py-12 text-center">
          <p className="text-sm font-medium text-[var(--ink-primary)]">
            No matching rooms found
          </p>
          <p className="text-xs text-[var(--ink-muted)] mt-1">
            Try switching the time slot, building filter, or clearing your search.
          </p>
          {(buildingFilter !== "ALL" || typeFilter !== "all" || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setBuildingFilter("ALL");
                setTypeFilter("all");
                setSearchQuery("");
                setStatusFilter("all");
              }}
              className="mt-3.5 h-8 px-3.5 rounded-xl text-xs font-medium bg-[var(--surface-elevated)] text-[var(--ink-primary)] border border-[var(--surface-border)] hover:border-[var(--brand-border)] transition-colors cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-1.5">
          {visibleStatuses.map((status) => (
            <RoomStatusRow
              key={status.room.room}
              status={status}
              onSelect={() => setSelectedRoom(status.room)}
            />
          ))}
        </div>
      )}

      {/* Honest Department-Scope Footnote */}
      <p className="text-[11.5px] text-[var(--ink-faint)] text-center pt-1 pb-2 leading-relaxed">
        Availability is calculated from the official DIU {deptMeta.code} routine PDF (
        {routine.routine_version}). Shared campus rooms may occasionally host classes from other
        departments.
      </p>

      {/* Native Room Schedule Bottom Sheet / Modal */}
      <RoomDetailSheet
        key={selectedRoom ? `${deptMeta.code}-${selectedRoom.room}-${selectedDay}` : "none"}
        room={selectedRoom}
        departmentCode={deptMeta.code}
        academicDays={deptMeta.academicDays}
        dayStartTime={deptMeta.dayStartTime}
        dayEndTime={deptMeta.dayEndTime}
        selectedDay={selectedDay}
        selectedSlot={selectedSlot}
        todayDay={dhakaCtx.todayDay}
        isOpen={selectedRoom !== null}
        onClose={() => setSelectedRoom(null)}
      />
    </div>
  );
}

function RoomStatusRow({
  status,
  onSelect,
}: {
  status: RoomSlotStatus;
  onSelect: () => void;
}) {
  const { room, isFree, currentClass, statusDetail } = status;

  return (
    <button
      type="button"
      onClick={onSelect}
      className="group relative w-full rounded-xl border border-[var(--surface-border)] bg-[var(--surface-card)] hover:border-[var(--brand-border)] hover:shadow-[var(--shadow-card-hover)] pl-4 pr-3 sm:pl-4.5 sm:pr-4 py-2.5 sm:py-3 text-left transition-all duration-150 cursor-pointer active:scale-[0.997] outline-hidden focus-visible:ring-2 focus-visible:ring-[var(--brand-focus-ring)] overflow-hidden flex items-center justify-between gap-3"
    >
      {/* Left 3px Availability Rail */}
      <span
        aria-hidden="true"
        className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full"
        style={{
          backgroundColor: isFree ? "var(--status-live)" : "var(--ink-faint)",
          opacity: isFree ? 1 : 0.45,
        }}
      />

      {/* Left: Room Code + Building */}
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-mono tabular-nums text-[13.5px] sm:text-sm font-semibold text-[var(--ink-primary)] truncate">
            {room.room}
          </span>
          {room.category === "lab" && (
            <span className="px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-[var(--surface-elevated)] text-[var(--ink-secondary)] shrink-0">
              Lab
            </span>
          )}
        </div>
        <p className="text-xs text-[var(--ink-muted)] truncate mt-0.5">
          {room.buildingLabel}
        </p>
      </div>

      {/* Right: Availability / Active Class Summary */}
      <div className="flex items-center gap-2 shrink-0 text-right">
        {isFree ? (
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--status-live)]">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--status-live)]" />
              <span>Free</span>
            </div>
            <p className="font-mono tabular-nums text-[11px] text-[var(--ink-muted)] mt-0.5">
              {statusDetail}
            </p>
          </div>
        ) : currentClass ? (
          <div className="max-w-[165px] sm:max-w-[230px]">
            <div className="text-xs font-medium text-[var(--ink-secondary)] truncate">
              <span className="font-mono">{formatCourseCode(currentClass.courseCode)}</span>
              <span className="opacity-40 mx-1">·</span>
              <span className="font-mono">{formatBatchSectionBadge(currentClass)}</span>
            </div>
            <p className="font-mono tabular-nums text-[11px] text-[var(--ink-faint)] mt-0.5">
              Until {formatTimeSlot12(currentClass.endTime)}
            </p>
          </div>
        ) : null}

        <ChevronRightIcon className="w-4 h-4 text-[var(--ink-faint)] group-hover:text-[var(--ink-secondary)] group-hover:translate-x-0.5 transition-all shrink-0 hidden sm:block" />
      </div>
    </button>
  );
}

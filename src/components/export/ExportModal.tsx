"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import { ScheduleItem, PublishedRoutine, StudentSetup } from "@/types/routine";
import { getScheduleTitle } from "@/lib/routine/schedule";
import { exportScheduleIcsFile } from "@/lib/calendar/icsGenerator";
import {
  CalendarIcon,
  DownloadIcon,
  FileTextIcon,
  ImageIcon,
  ShareIcon,
  XIcon,
} from "@/components/ui/Icons";
import ResponsiveSheet from "@/components/ui/ResponsiveSheet";

interface ExportModalProps {
  routine: PublishedRoutine;
  setup: StudentSetup;
  items: ScheduleItem[];
  isOpen: boolean;
  onClose: () => void;
  onOpenShare?: () => void;
}

export default function ExportModal({
  routine,
  setup,
  items,
  isOpen,
  onClose,
  onOpenShare,
}: ExportModalProps) {
  const [downloading, setDownloading] = useState<string | null>(null);

  if (!isOpen) return null;

  const scheduleTitle = getScheduleTitle(setup, items);

  const handleIcsExport = () => {
    try {
      setDownloading("ics");
      exportScheduleIcsFile(setup, routine, items);
      toast.success("Downloaded calendar file (.ics)");
    } catch (err) {
      console.error("ICS export error:", err);
      toast.error("Failed to generate calendar file. Please try again.");
    } finally {
      setDownloading(null);
    }
  };

  return (
    <ResponsiveSheet
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Export Schedule"
      maxWidthClass="max-w-md"
    >
      {/* Header */}
      <div className="px-5 py-3.5 sm:py-4 border-b border-[var(--surface-border)] flex items-start justify-between gap-3 shrink-0">
          <div className="space-y-0.5 min-w-0">
            <h2 className="text-base font-semibold font-sans text-[var(--ink-primary)] tracking-tight">
              Export Schedule
            </h2>
            <p className="text-xs text-[var(--ink-muted)] truncate">
              {scheduleTitle} · {items.length} {items.length === 1 ? "class" : "classes"} / week
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl hover:bg-[var(--surface-elevated)] flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer active:scale-95 shrink-0"
            aria-label="Close"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-5 space-y-3 max-h-[75vh] overflow-y-auto">
          {/* 1. Share Routine Link Action */}
          {onOpenShare && (
            <div className="p-3.5 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-ground)]/60 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[var(--accent-surface)] text-[var(--accent-text)] flex items-center justify-center shrink-0">
                  <ShareIcon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs font-medium text-[var(--ink-primary)] truncate">
                    Share Routine Link &amp; QR
                  </h3>
                  <p className="text-[11px] text-[var(--ink-muted)] truncate">
                    Send to friends or scan with phone camera
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenShare();
                }}
                className="h-8 px-3 rounded-lg bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)] border border-[var(--surface-border)] hover:border-[var(--brand-border)] text-xs font-medium text-[var(--ink-primary)] active:scale-95 transition-colors cursor-pointer shrink-0"
              >
                Share
              </button>
            </div>
          )}

          {/* 2. Calendar Sync */}
          <div className="p-3.5 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-ground)]/60 space-y-3">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-[var(--accent-surface)] text-[var(--accent-text)] flex items-center justify-center shrink-0 mt-0.5">
                <CalendarIcon className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-xs font-medium text-[var(--ink-primary)]">
                    Calendar File
                  </h3>
                  <span className="px-1.5 py-0.5 rounded font-mono text-[10px] font-medium bg-[var(--surface-card)] border border-[var(--surface-border)] text-[var(--ink-secondary)]">
                    .ics
                  </span>
                </div>
                <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed">
                  Imports into Google Calendar, Apple Calendar, and Outlook with weekly recurrence.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleIcsExport}
              disabled={downloading === "ics"}
              className="w-full h-10 sm:h-9 px-3 bg-[var(--accent-primary)] hover:bg-[var(--brand-accent-hover)] text-white text-xs font-medium rounded-xl active:scale-[0.99] transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <DownloadIcon className="w-3.5 h-3.5" />
              <span>{downloading === "ics" ? "Generating…" : "Download Calendar (.ics)"}</span>
            </button>
          </div>

          {/* 3. Official Vector PDF (Paused / Redesigning) */}
          <div className="p-3.5 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-ground)]/40 space-y-2.5 opacity-80">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-[var(--surface-elevated)] text-[var(--ink-muted)] flex items-center justify-center shrink-0 mt-0.5">
                <FileTextIcon className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h3 className="text-xs font-medium text-[var(--ink-primary)]">
                    Official DIU Routine PDF
                  </h3>
                  <span className="px-1.5 py-0.5 rounded font-mono text-[10px] font-medium bg-[var(--surface-card)] border border-[var(--surface-border)] text-[var(--ink-muted)]">
                    .pdf
                  </span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[var(--surface-elevated)] text-[var(--ink-muted)]">
                    Coming soon
                  </span>
                </div>
                <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed">
                  Printable vector timetable layout. Temporarily paused while we redesign the grid structure.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled
              className="w-full py-2 px-3 bg-[var(--surface-elevated)] text-[var(--ink-muted)] border border-[var(--surface-border)] text-xs font-medium rounded-xl cursor-not-allowed flex items-center justify-center gap-2 select-none"
            >
              <span>Coming Soon · Redesigning Layout</span>
            </button>
          </div>

          {/* 4. High-Res Image Card (Paused / Redesigning) */}
          <div className="p-3.5 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-ground)]/40 space-y-2.5 opacity-80">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-[var(--surface-elevated)] text-[var(--ink-muted)] flex items-center justify-center shrink-0 mt-0.5">
                <ImageIcon className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h3 className="text-xs font-medium text-[var(--ink-primary)]">
                    Shareable Routine Image
                  </h3>
                  <span className="px-1.5 py-0.5 rounded font-mono text-[10px] font-medium bg-[var(--surface-card)] border border-[var(--surface-border)] text-[var(--ink-muted)]">
                    .png
                  </span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[var(--surface-elevated)] text-[var(--ink-muted)]">
                    Coming soon
                  </span>
                </div>
                <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed">
                  High-res image card for mobile lock screens. Temporarily paused while we polish the card layout.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled
              className="w-full py-2 px-3 bg-[var(--surface-elevated)] text-[var(--ink-muted)] border border-[var(--surface-border)] text-xs font-medium rounded-xl cursor-not-allowed flex items-center justify-center gap-2 select-none"
            >
              <span>Coming Soon · Redesigning Layout</span>
            </button>
          </div>
        </div>
    </ResponsiveSheet>
  );
}

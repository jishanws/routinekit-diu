"use client";

import React from "react";
import { AlertCircleIcon, RotateCcwIcon, CheckIcon } from "@/components/ui/Icons";

interface VersionNoticeBannerProps {
  oldVersion?: string;
  newVersion: string;
  hasCustomizations?: boolean;
  customCourseCount?: number;
  onAcknowledge: () => void;
  onResetCustomizations?: () => void;
}

export default function VersionNoticeBanner({
  oldVersion,
  newVersion,
  hasCustomizations = false,
  customCourseCount = 0,
  onAcknowledge,
  onResetCustomizations,
}: VersionNoticeBannerProps) {
  if (!oldVersion || oldVersion === newVersion) return null;

  return (
    <div className="max-w-3xl mx-auto px-3.5 py-2.5 sm:px-4 sm:py-3 bg-[var(--surface-card)] border border-[var(--surface-border)] rounded-xl text-xs animate-in slide-in-from-top-2">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4">
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[var(--accent-surface)] text-[var(--accent-text)] flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
            <AlertCircleIcon className="w-3.5 h-3.5 shrink-0" />
          </div>

          <div className="min-w-0">
            <p className="text-[var(--ink-primary)] font-medium leading-snug">
              Routine updated to{" "}
              <span className="font-mono text-[var(--accent-text)]">{newVersion}</span>
              <span className="text-[var(--ink-muted)] font-normal">
                {" "}
                — Your enrolled courses and rooms are synced.
              </span>
            </p>

            {hasCustomizations && (
              <p className="text-[var(--ink-muted)] text-[11px] mt-0.5">
                {customCourseCount > 0
                  ? `${customCourseCount} custom course edit${customCourseCount > 1 ? "s" : ""} kept intact.`
                  : "Your personal schedule edits were kept intact."}
              </p>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-1.5 shrink-0 pl-9.5 sm:pl-0">
          {hasCustomizations && onResetCustomizations && (
            <button
              type="button"
              onClick={onResetCustomizations}
              className="h-7.5 px-2.5 bg-[var(--surface-elevated)] hover:bg-[var(--surface-muted)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] font-medium rounded-lg border border-[var(--surface-border)] transition-colors cursor-pointer active:scale-95 flex items-center gap-1.5"
              title="Discard custom overrides and snap to the official routine"
            >
              <RotateCcwIcon className="w-3 h-3 text-[var(--ink-muted)]" />
              <span>Reset</span>
            </button>
          )}

          <button
            type="button"
            onClick={onAcknowledge}
            className="h-7.5 px-3 bg-[var(--accent-primary)] hover:bg-[var(--brand-accent-hover)] text-white font-medium rounded-lg transition-colors cursor-pointer active:scale-95 flex items-center gap-1.5"
          >
            <CheckIcon className="w-3 h-3" />
            <span>{hasCustomizations ? "Keep edits" : "Got it"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

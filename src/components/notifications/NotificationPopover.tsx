"use client";

import React, { useEffect, useRef } from "react";
import { PublishedRoutine } from "@/types/routine";
import ResponsiveSheet, { useIsMobile } from "@/components/ui/ResponsiveSheet";

interface NotificationPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  routine: PublishedRoutine | null;
  versionDrift: {
    hasDrift: boolean;
    oldVersion?: string;
    newVersion: string;
    hasCustomizations?: boolean;
    customCourseCount?: number;
  };
  onAcknowledgeVersion?: () => void;
  onResetCustomizations?: () => void;
  conflictsCount?: number;
  onOpenSetup?: () => void;
}

function formatUpdateTimestamp(isoString?: string): string {
  if (!isoString) return "Recently";
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: "Asia/Dhaka",
    }).format(d);
  } catch {
    return isoString;
  }
}

export default function NotificationPopover({
  isOpen,
  onClose,
  routine,
  versionDrift,
  onAcknowledgeVersion,
}: NotificationPopoverProps) {
  const popoverRef = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();

  // Close on Escape key (desktop popover)
  useEffect(() => {
    if (!isOpen || isMobile) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isMobile, onClose]);

  if (!isOpen) return null;

  const hasNewVersion = Boolean(versionDrift?.hasDrift);
  const version = versionDrift?.newVersion || routine?.routine_version || "5.1";
  const formattedTime = formatUpdateTimestamp(routine?.published_at);

  const content = (
    <>
      <div className="px-4 py-3 sm:py-2.5 border-b border-[var(--surface-border-subtle)] flex items-center justify-between">
        <span className="text-sm sm:text-xs font-semibold sm:font-medium text-[var(--ink-primary)]">
          Notifications
        </span>
        {hasNewVersion && (
          <span className="text-[11px] font-medium text-[var(--accent-text)]">
            1 new
          </span>
        )}
      </div>

      <div className="p-4 sm:p-3.5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-3.5 flex items-center justify-between gap-2.5 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          {hasNewVersion && (
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)] shrink-0" />
          )}
          <span className="font-medium text-[var(--ink-primary)] whitespace-nowrap">
            CSE Routine {version}
          </span>
          <span className="text-[var(--ink-faint)] select-none">·</span>
          <span className="font-mono text-[11px] text-[var(--ink-muted)] truncate">
            {formattedTime}
          </span>
        </div>

        {hasNewVersion && (
          <button
            type="button"
            onClick={() => {
              if (onAcknowledgeVersion) onAcknowledgeVersion();
              onClose();
            }}
            className="text-xs sm:text-[11px] font-medium text-[var(--accent-text)] hover:underline cursor-pointer shrink-0 ml-1 py-1"
          >
            Dismiss
          </button>
        )}
      </div>
    </>
  );

  if (isMobile) {
    return (
      <ResponsiveSheet
        open={isOpen}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
        title="Notifications"
      >
        {content}
      </ResponsiveSheet>
    );
  }

  return (
    <>
      {/* Invisible overlay for click-outside dismissal */}
      <div
        className="fixed inset-0 z-40"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Floating Popover anchored below bell (Desktop) */}
      <div
        ref={popoverRef}
        role="dialog"
        aria-label="Notifications"
        className="absolute right-0 top-full mt-2 w-88 z-50 rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
      >
        {content}
      </div>
    </>
  );
}

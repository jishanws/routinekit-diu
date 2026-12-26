"use client";

import React from "react";
import {
  XIcon,
  RoutineKitMark,
  GithubIcon,
  StarIcon,
  CheckIcon,
  ExternalLinkIcon,
} from "@/components/ui/Icons";
import ResponsiveSheet from "@/components/ui/ResponsiveSheet";

interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function AboutModal({ isOpen, onClose }: AboutModalProps) {
  if (!isOpen) return null;

  return (
    <ResponsiveSheet
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="About RoutineKit"
      maxWidthClass="max-w-xl"
    >
      {/* Modal Header */}
      <div className="px-5 sm:px-6 py-3.5 sm:py-4 border-b border-[var(--surface-border)] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <RoutineKitMark className="w-7 h-7 shrink-0" />
          <div>
            <h3 className="text-base font-sans font-semibold text-[var(--ink-primary)] tracking-tight leading-none">
              About RoutineKit
            </h3>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              DIU CSE Timetable &amp; Schedule Planner
            </p>
          </div>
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

      {/* Modal Scrollable Body */}
      <div className="p-5 sm:p-6 space-y-5 text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed overflow-y-auto flex-1">
        <div className="p-4 rounded-xl bg-[var(--surface-ground)]/60 border border-[var(--surface-border)] space-y-1">
          <p className="font-medium text-[var(--ink-primary)] text-sm">
            Fast, calm, student-focused routine planner.
          </p>
          <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
            RoutineKit turns multi-page DIU CSE class routine PDFs into a clean, personalized weekly timetable with calendar sync and instant link sharing.
          </p>
        </div>

        <div className="space-y-2.5">
          <h4 className="text-xs font-sans font-semibold text-[var(--ink-primary)] flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)]" />
            Who is it for
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <div className="p-3 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-card)]">
              <strong className="block text-[var(--ink-primary)] font-medium mb-0.5">
                Regular Students
              </strong>
              Select your batch and section to get your weekly schedule instantly.
            </div>
            <div className="p-3 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-card)]">
              <strong className="block text-[var(--ink-primary)] font-medium mb-0.5">
                Retakers &amp; Mixed Batches
              </strong>
              Combine regular classes with retakes from other batches with clash alerts.
            </div>
            <div className="p-3 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-card)]">
              <strong className="block text-[var(--ink-primary)] font-medium mb-0.5">
                Class Representatives
              </strong>
              Share section routines via 1-click links and QR codes in seconds.
            </div>
            <div className="p-3 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-card)]">
              <strong className="block text-[var(--ink-primary)] font-medium mb-0.5">
                Faculty &amp; Teachers
              </strong>
              Quickly check room numbers, teaching slots, and daily agendas across campus.
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          <h4 className="text-xs font-sans font-semibold text-[var(--ink-primary)] flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)]" />
            How it works
          </h4>
          <ul className="space-y-2 text-xs">
            <li className="flex items-start gap-2">
              <CheckIcon className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[var(--ink-primary)] font-medium">Official Source of Truth:</strong>{" "}
                Parsed directly from published DIU CSE routine PDFs.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckIcon className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[var(--ink-primary)] font-medium">100% Client-Side Privacy:</strong>{" "}
                No accounts or logins — everything stays in your browser&apos;s local storage.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckIcon className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[var(--ink-primary)] font-medium">Offline-First Static App:</strong>{" "}
                Loads instantly and works offline on mobile and desktop.
              </span>
            </li>
          </ul>
        </div>

        <div className="pt-2 border-t border-[var(--surface-border-subtle)] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div>
            <span>Developed by </span>
            <a
              href="https://jishan.dev"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[var(--ink-primary)] hover:text-[var(--accent-text)] hover:underline inline-flex items-center gap-0.5 transition-colors"
            >
              Jishan
              <ExternalLinkIcon className="w-3 h-3 text-[var(--ink-muted)]" />
            </a>
          </div>

          <a
            href="https://github.com/jishanws/routinekit-diu"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--surface-elevated)] hover:bg-[var(--surface-muted)] text-[var(--ink-primary)] border border-[var(--surface-border)] font-medium transition-colors group active:scale-95"
          >
            <GithubIcon className="w-3.5 h-3.5" />
            <span>Star on GitHub</span>
            <StarIcon className="w-3.5 h-3.5 text-[var(--ink-muted)] group-hover:text-[var(--accent-text)] transition-colors" />
          </a>
        </div>
      </div>

      {/* Modal Footer */}
      <div className="px-5 sm:px-6 py-3 pb-[calc(0.875rem+env(safe-area-inset-bottom,0px))] sm:py-3.5 border-t border-[var(--surface-border)] bg-[var(--surface-card)] flex justify-end shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="w-full sm:w-auto h-10 sm:h-8.5 px-5 bg-[var(--accent-primary)] hover:bg-[var(--brand-accent-hover)] text-white font-medium rounded-xl active:scale-95 transition-colors text-xs cursor-pointer text-center"
        >
          Got it
        </button>
      </div>
    </ResponsiveSheet>
  );
}

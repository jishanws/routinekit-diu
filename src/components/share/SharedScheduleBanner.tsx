"use client";

import React from "react";
import { motion } from "motion/react";
import { StudentSetup } from "@/types/routine";
import { ShareIcon, CheckIcon, XIcon } from "@/components/ui/Icons";

interface SharedScheduleBannerProps {
  sharedSetup: StudentSetup;
  title: string;
  onApply: () => void;
  onDismiss: () => void;
}

export default function SharedScheduleBanner({
  title,
  onApply,
  onDismiss,
}: SharedScheduleBannerProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.16, ease: "easeOut" }}
      className="max-w-3xl mx-auto px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-xl bg-[var(--surface-card)] border border-[var(--accent-border)] text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4"
    >
      <div className="flex items-start sm:items-center gap-2.5 min-w-0">
        <div className="w-7 h-7 rounded-lg bg-[var(--accent-surface)] text-[var(--accent-text)] flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
          <ShareIcon className="w-3.5 h-3.5" />
        </div>
        <div className="min-w-0">
          <p className="text-[var(--ink-primary)] font-medium leading-snug">
            Previewing shared routine{" "}
            <span className="font-mono text-[var(--accent-text)]">{title}</span>
          </p>
          <p className="text-[11px] text-[var(--ink-muted)] mt-0.5">
            Save it to replace your current schedule, or dismiss to keep yours.
          </p>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center gap-1.5 shrink-0 pl-9.5 sm:pl-0">
        <button
          type="button"
          onClick={onApply}
          className="h-7.5 px-3 rounded-lg bg-[var(--accent-primary)] hover:bg-[var(--brand-accent-hover)] text-white text-xs font-medium flex items-center justify-center gap-1.5 active:scale-95 transition-colors cursor-pointer"
        >
          <CheckIcon className="w-3 h-3 shrink-0" />
          <span>Save routine</span>
        </button>

        <button
          type="button"
          onClick={onDismiss}
          className="h-7.5 px-2.5 rounded-lg hover:bg-[var(--surface-elevated)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] border border-[var(--surface-border)] text-xs font-medium flex items-center justify-center gap-1 active:scale-95 transition-colors cursor-pointer shrink-0"
          title="Dismiss shared routine and return to saved routine"
        >
          <XIcon className="w-3 h-3 shrink-0" />
          <span>Keep mine</span>
        </button>
      </div>
    </motion.div>
  );
}

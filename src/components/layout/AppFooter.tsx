"use client";

import React from "react";
import { GithubIcon, StarIcon } from "@/components/ui/Icons";

export default function AppFooter() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="mt-6 md:mt-8 border-t border-[var(--surface-border-subtle)] py-3 md:py-5 text-[11px] md:text-xs text-[var(--ink-muted)]">
      {/* Ultra-compact native single line on mobile (< md) */}
      <div className="md:hidden max-w-4xl w-full mx-auto px-3.5 flex items-center justify-center gap-1.5 text-[var(--ink-faint)]">
        <span>RoutineKit · DIU</span>
        <span className="opacity-40">·</span>
        <a
          href="https://github.com/jishanws/routinekit-diu"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[var(--ink-muted)] hover:text-[var(--accent-text)] transition-colors font-medium"
        >
          <GithubIcon className="w-3 h-3 shrink-0" />
          <span>GitHub</span>
        </a>
        <span className="opacity-40">·</span>
        <a
          href="https://jishan.dev"
          target="_blank"
          rel="noopener noreferrer"
          className="text-[var(--ink-muted)] hover:text-[var(--accent-text)] transition-colors font-medium"
        >
          Jishan
        </a>
      </div>

      {/* Full editorial footer on desktop (md+) */}
      <div className="hidden md:flex max-w-4xl w-full mx-auto px-6 lg:px-8 items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <span>Built for Daffodil International University · Open source on</span>
          <a
            href="https://github.com/jishanws/routinekit-diu"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[var(--ink-secondary)] hover:text-[var(--accent-text)] transition-colors group cursor-pointer font-medium shrink-0"
            title="Star RoutineKit on GitHub"
          >
            <GithubIcon className="w-3.5 h-3.5 text-[var(--ink-secondary)] group-hover:text-[var(--ink-primary)] transition-colors shrink-0" />
            <span className="underline underline-offset-2 decoration-[var(--surface-border)] group-hover:decoration-[var(--ink-secondary)]">
              GitHub
            </span>
            <StarIcon className="w-3 h-3 text-[var(--ink-secondary)] group-hover:text-[var(--ink-primary)] group-hover:scale-110 transition-transform shrink-0" />
          </a>
        </div>

        <div className="flex items-center gap-1.5 text-[var(--ink-muted)]">
          <span>
            © {currentYear} RoutineKit · Developed by{" "}
            <a
              href="https://jishan.dev"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[var(--ink-primary)] hover:text-[var(--accent-text)] hover:underline underline-offset-2 transition-colors"
            >
              Jishan
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}

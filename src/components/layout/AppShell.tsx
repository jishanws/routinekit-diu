"use client";

import React, { ReactNode, useEffect, useState } from "react";
import Link from "next/link";
import ThemeToggle from "@/components/ui/ThemeToggle";
import AppFooter from "@/components/layout/AppFooter";
import NotificationPopover from "@/components/notifications/NotificationPopover";
import GlobalSearchDialog from "@/components/search/GlobalSearchDialog";
import {
  APP_NAV_ITEMS,
  AppSectionId,
  DesktopSidebar,
  MobileBottomNav,
} from "@/components/layout/AppNav";
import {
  RoutineKitMark,
  SlidersIcon,
  DownloadIcon,
  BellIcon,
  ShareIcon,
  SearchIcon,
} from "@/components/ui/Icons";
import { PublishedRoutine } from "@/types/routine";

interface AppShellProps {
  activeSection?: AppSectionId;
  onOpenSetup?: () => void;
  onOpenExport?: () => void;
  onOpenShare?: () => void;
  routine?: PublishedRoutine | null;
  versionDrift?: {
    hasDrift: boolean;
    oldVersion?: string;
    newVersion: string;
    hasCustomizations?: boolean;
    customCourseCount?: number;
  };
  onAcknowledgeVersion?: () => void;
  onResetCustomizations?: () => void;
  conflictsCount?: number;
  isOffline?: boolean;
  children: ReactNode;
}

export default function AppShell({
  activeSection = "timetable",
  onOpenSetup,
  onOpenExport,
  onOpenShare,
  routine,
  versionDrift,
  onAcknowledgeVersion,
  onResetCustomizations,
  conflictsCount = 0,
  isOffline = false,
  children,
}: AppShellProps) {
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  // Global Cmd+K / Ctrl+K shortcut to open unified quick search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const hasUnread = Boolean(versionDrift?.hasDrift);
  const currentNav =
    APP_NAV_ITEMS.find((item) => item.id === activeSection) || APP_NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-transparent text-[var(--ink-primary)] transition-colors flex font-sans relative">
      {/* Desktop Slim Left Sidebar (md+) */}
      <DesktopSidebar activeSection={activeSection} routine={routine} />

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen pb-[64px] md:pb-0">
        {/* Clean Top Masthead */}
        <header className="sticky top-0 z-40 h-[52px] md:h-[56px] border-b border-[var(--surface-border)] bg-[var(--surface-card)]/78 backdrop-blur-xl flex items-center pt-safe transform-gpu">
          <div className="max-w-4xl w-full mx-auto px-3.5 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4">
            {/* Left: Brand on Mobile (< md), Subtle Section Title on Desktop (md+) */}
            <div className="flex items-center gap-2 min-w-0 shrink-0">
              <Link
                href="/"
                className="md:hidden flex items-center gap-2 shrink-0 outline-hidden focus-visible:ring-2 focus-visible:ring-[var(--brand-focus-ring)] rounded-lg"
              >
                <div className="transition-transform active:scale-95 shrink-0">
                  <RoutineKitMark className="w-7 h-7" />
                </div>
                <span className="font-sans font-semibold text-[15px] text-[var(--ink-primary)] tracking-tight">
                  RoutineKit
                </span>
              </Link>

              <div className="hidden md:flex items-center gap-2 text-sm tracking-tight">
                <span className="font-semibold text-[var(--ink-primary)]">RoutineKit</span>
                <span className="text-[var(--ink-faint)]">/</span>
                <span className="font-medium text-[var(--ink-secondary)]">
                  {currentNav.label}
                </span>
              </div>
            </div>

            {/* Right: Context Action Bar */}
            <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
              {/* Unified Global Search Trigger (⌘K) */}
              <button
                type="button"
                onClick={() => setIsSearchOpen(true)}
                title="Quick search courses, teachers, and rooms (⌘K)"
                aria-label="Quick search"
                className="h-8 w-8 sm:w-auto sm:px-2.5 rounded-xl hover:bg-[var(--surface-elevated)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] text-xs font-medium transition-colors cursor-pointer active:scale-95 flex items-center justify-center gap-1.5 shrink-0 outline-hidden focus-visible:ring-2 focus-visible:ring-[var(--brand-focus-ring)]"
              >
                <SearchIcon className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden md:inline">Search</span>
                <kbd className="hidden lg:inline-flex items-center px-1 py-0.5 rounded font-mono text-[10px] text-[var(--ink-faint)] bg-[var(--surface-elevated)] border border-[var(--surface-border)]">
                  ⌘K
                </kbd>
              </button>

              {/* Manage Routine Button */}
              {onOpenSetup && (
                <button
                  type="button"
                  onClick={onOpenSetup}
                  title="Configure Batch & Courses"
                  aria-label="Configure Batch & Courses"
                  className="h-8 px-2.5 sm:px-3 mr-0.5 sm:mr-1 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-elevated)]/80 hover:bg-[var(--surface-muted)]/80 hover:border-[var(--brand-border)] text-[var(--ink-primary)] text-xs font-medium transition-all cursor-pointer active:scale-95 flex items-center justify-center gap-1.5 shrink-0 outline-hidden focus-visible:ring-2 focus-visible:ring-[var(--brand-focus-ring)]"
                >
                  <SlidersIcon className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0" />
                  <span className="hidden sm:inline">Setup</span>
                </button>
              )}

              {/* Share Button */}
              {onOpenShare && (
                <button
                  type="button"
                  onClick={onOpenShare}
                  title="Share Timetable"
                  aria-label="Share Timetable"
                  className="h-8 px-2 sm:px-2.5 rounded-xl hover:bg-[var(--surface-elevated)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] text-xs font-medium transition-colors cursor-pointer active:scale-95 flex items-center justify-center gap-1.5 shrink-0 outline-hidden focus-visible:ring-2 focus-visible:ring-[var(--brand-focus-ring)]"
                >
                  <ShareIcon className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">Share</span>
                </button>
              )}

              {/* Export Button */}
              {onOpenExport && (
                <button
                  type="button"
                  onClick={onOpenExport}
                  title="Export Routine"
                  aria-label="Export Routine"
                  className="h-8 px-2 sm:px-2.5 rounded-xl hover:bg-[var(--surface-elevated)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] text-xs font-medium transition-colors cursor-pointer active:scale-95 flex items-center justify-center gap-1.5 shrink-0 outline-hidden focus-visible:ring-2 focus-visible:ring-[var(--brand-focus-ring)]"
                >
                  <DownloadIcon className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">Export</span>
                </button>
              )}

              {/* Subtle Divider */}
              {(onOpenSetup || onOpenShare || onOpenExport) && (
                <span
                  className="hidden sm:block h-4 w-px bg-[var(--surface-border)] mx-1"
                  aria-hidden="true"
                />
              )}

              {/* Notification Bell with Floating Popover */}
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setIsNotificationOpen((prev) => !prev)}
                  title={hasUnread ? "New routine version published" : "Notifications"}
                  aria-label="Notifications"
                  aria-expanded={isNotificationOpen}
                  className={`w-8 h-8 rounded-xl transition-colors cursor-pointer active:scale-95 flex items-center justify-center shrink-0 relative outline-hidden focus-visible:ring-2 focus-visible:ring-[var(--brand-focus-ring)] ${
                    isNotificationOpen
                      ? "bg-[var(--surface-elevated)] text-[var(--ink-primary)]"
                      : hasUnread
                      ? "text-[var(--ink-primary)] hover:bg-[var(--surface-elevated)]"
                      : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-elevated)]"
                  }`}
                >
                  <BellIcon className="w-4 h-4 shrink-0" />
                  {hasUnread && (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[var(--accent-primary)] ring-2 ring-[var(--surface-card)]" />
                  )}
                </button>

                {/* Minimal Notification Popover */}
                <NotificationPopover
                  isOpen={isNotificationOpen}
                  onClose={() => setIsNotificationOpen(false)}
                  routine={routine ?? null}
                  versionDrift={
                    versionDrift ?? {
                      hasDrift: false,
                      newVersion: routine?.routine_version || "",
                      hasCustomizations: false,
                      customCourseCount: 0,
                    }
                  }
                  onAcknowledgeVersion={onAcknowledgeVersion}
                  onResetCustomizations={onResetCustomizations}
                  conflictsCount={conflictsCount}
                  onOpenSetup={onOpenSetup}
                />
              </div>

              {/* Theme Toggle */}
              <ThemeToggle />
            </div>
          </div>
        </header>

        {/* Offline Mode Status Banner */}
        {isOffline && (
          <div
            role="status"
            aria-live="polite"
            className="bg-[var(--surface-elevated)] border-b border-[var(--surface-border)] px-4 py-1.5 text-center text-xs font-mono text-[var(--ink-secondary)] flex items-center justify-center gap-2 select-none"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--ink-secondary)] opacity-70 animate-pulse" />
            <span>Offline mode · Showing cached routine</span>
          </div>
        )}

        {/* Main Content Workspace */}
        <main className="max-w-4xl w-full mx-auto px-3.5 sm:px-6 lg:px-8 py-2.5 sm:py-5 flex-1 relative">
          {children}
        </main>

        {/* Designed Footer */}
        <AppFooter />
      </div>

      {/* Native Mobile Bottom Tab Bar (< md) */}
      <MobileBottomNav activeSection={activeSection} />

      {/* Unified Global Quick Search (⌘K) */}
      <GlobalSearchDialog
        open={isSearchOpen}
        onOpenChange={setIsSearchOpen}
        routine={routine}
      />
    </div>
  );
}

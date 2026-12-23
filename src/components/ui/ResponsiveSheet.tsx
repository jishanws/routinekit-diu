"use client";

import React, { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Drawer } from "vaul";

function subscribeMobile(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const mql = window.matchMedia("(max-width: 639px)");
  mql.addEventListener("change", callback);
  return () => mql.removeEventListener("change", callback);
}

function getMobileSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(max-width: 639px)").matches;
}

function getServerMobileSnapshot(): boolean {
  return false;
}

/**
 * Hydration-safe hook that returns true on mobile viewports (< 640px).
 */
export function useIsMobile(): boolean {
  return useSyncExternalStore(
    subscribeMobile,
    getMobileSnapshot,
    getServerMobileSnapshot
  );
}

interface ResponsiveSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  /** Desktop modal max-width utility (default: "max-w-md") */
  maxWidthClass?: string;
  /** Mobile drawer height/max-height utility (default: "max-h-[90dvh]") */
  mobileHeightClass?: string;
  /** Desktop modal max-height utility (default: "max-h-[88vh]") */
  desktopHeightClass?: string;
  children: React.ReactNode;
}

/**
 * Native swipe-to-dismiss bottom sheet (vaul) on mobile (< 640px),
 * and a clean centered dialog on desktop (>= 640px).
 */
export default function ResponsiveSheet({
  open,
  onOpenChange,
  title = "Dialog",
  maxWidthClass = "max-w-md",
  mobileHeightClass = "max-h-[90dvh]",
  desktopHeightClass = "max-h-[88vh]",
  children,
}: ResponsiveSheetProps) {
  const isMobile = useIsMobile();

  // Desktop Escape key dismissal & scroll lock
  useEffect(() => {
    if (!open || isMobile) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenChange(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, isMobile, onOpenChange]);

  if (isMobile) {
    return (
      <Drawer.Root open={open} onOpenChange={onOpenChange} shouldScaleBackground={false}>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-[55] bg-black/55 backdrop-blur-[2px]" />
          <Drawer.Content
            aria-label={title}
            onPointerDownOutside={(e) => {
              const target = e.target as HTMLElement | null;
              if (target?.closest("[data-radix-popper-content-wrapper]")) {
                e.preventDefault();
              }
            }}
            onInteractOutside={(e) => {
              const target = e.target as HTMLElement | null;
              if (target?.closest("[data-radix-popper-content-wrapper]")) {
                e.preventDefault();
              }
            }}
            className={`fixed inset-x-0 bottom-0 z-[60] flex flex-col rounded-t-[24px] border-t border-[var(--surface-border)] bg-[var(--surface-card)] text-[var(--ink-primary)] shadow-2xl outline-hidden ${mobileHeightClass}`}
          >
            <Drawer.Title className="sr-only">{title}</Drawer.Title>
            {/* Native swipe grab handle */}
            <div className="pt-2.5 pb-1 flex justify-center shrink-0">
              <div className="w-10 h-1 rounded-full bg-[var(--ink-faint)]/40" />
            </div>
            <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
              {children}
            </div>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    );
  }

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px] overscroll-contain transition-opacity"
      onClick={(e) => {
        if (e.target === e.currentTarget) onOpenChange(false);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`bg-[var(--surface-card)] border border-[var(--surface-border)] rounded-2xl w-full ${maxWidthClass} ${desktopHeightClass} flex flex-col shadow-2xl overflow-hidden text-[var(--ink-primary)] animate-in fade-in zoom-in-95 duration-150`}
      >
        {children}
      </div>
    </div>,
    document.body
  );
}

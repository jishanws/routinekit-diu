"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { motion, AnimatePresence } from "motion/react";
import { CheckIcon, SunIcon, MoonIcon } from "@/components/ui/Icons";
import {
  THEMES,
  THEME_STORAGE_KEY,
  CANVAS_STORAGE_KEY,
  ThemeId,
  CanvasMode,
  resolveCurrentTheme,
  resolveCanvasMode,
  applyThemeToDocument,
  getThemeDefinition,
} from "@/lib/theme";

const emptySubscribe = () => () => {};

function subscribeTheme(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("routinekit-theme-change", callback);
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("routinekit-theme-change", callback);
    media.removeEventListener("change", callback);
  };
}

function getServerThemeSnapshot(): ThemeId {
  return "midnight";
}

function getServerCanvasSnapshot(): CanvasMode {
  return "textured";
}

export default function ThemeToggle() {
  const isClient = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const currentTheme = useSyncExternalStore(
    subscribeTheme,
    resolveCurrentTheme,
    getServerThemeSnapshot
  );
  const canvasMode = useSyncExternalStore(
    subscribeTheme,
    resolveCanvasMode,
    getServerCanvasSnapshot
  );

  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    applyThemeToDocument(currentTheme, canvasMode);
  }, [currentTheme, canvasMode]);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const selectTheme = (
    themeId: ThemeId,
    e: React.MouseEvent<HTMLButtonElement>
  ) => {
    if (themeId === currentTheme) {
      setIsOpen(false);
      return;
    }

    const commit = () => {
      localStorage.setItem(THEME_STORAGE_KEY, themeId);
      applyThemeToDocument(themeId, canvasMode);
      window.dispatchEvent(new Event("routinekit-theme-change"));
    };

    const doc = document as Document & {
      startViewTransition?: (callback: () => void) => { ready: Promise<void> };
    };

    const supportsViewTransition =
      typeof doc.startViewTransition === "function" &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!supportsViewTransition) {
      document.documentElement.classList.add("theme-transitioning");
      commit();
      setTimeout(() => {
        document.documentElement.classList.remove("theme-transitioning");
      }, 320);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX && e.clientX !== 0 ? e.clientX : rect.left + rect.width / 2;
    const y = e.clientY && e.clientY !== 0 ? e.clientY : rect.top + rect.height / 2;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const transition = doc.startViewTransition(() => {
      commit();
    });

    transition.ready.then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${endRadius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 380,
          easing: "cubic-bezier(0.2, 0, 0, 1)",
          pseudoElement: "::view-transition-new(root)",
        }
      );
    });
  };

  const toggleCanvas = () => {
    const next: CanvasMode = canvasMode === "textured" ? "plain" : "textured";
    localStorage.setItem(CANVAS_STORAGE_KEY, next);
    applyThemeToDocument(currentTheme, next);
    window.dispatchEvent(new Event("routinekit-theme-change"));
  };

  const activeDef = getThemeDefinition(currentTheme);

  if (!isClient) {
    return (
      <button
        type="button"
        aria-label="Theme selector placeholder"
        className="w-8 h-8 rounded-xl text-[var(--ink-muted)] flex items-center justify-center opacity-0 shrink-0"
      >
        <span className="w-4 h-4" />
      </button>
    );
  }

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        title={`Theme: ${activeDef.name}`}
        aria-label={`Appearance theme (${activeDef.name})`}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className={`w-8 h-8 rounded-xl transition-colors cursor-pointer active:scale-95 flex items-center justify-center shrink-0 outline-hidden focus-visible:ring-2 focus-visible:ring-[var(--brand-focus-ring)] ${
          isOpen
            ? "bg-[var(--surface-elevated)] text-[var(--ink-primary)]"
            : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-elevated)]"
        }`}
      >
        {activeDef.mode === "dark" ? (
          <MoonIcon className="w-4 h-4 text-[var(--accent-text)]" />
        ) : (
          <SunIcon className="w-4 h-4 text-[var(--accent-text)]" />
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            role="menu"
            aria-label="Choose appearance theme"
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.97 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="absolute right-0 top-[calc(100%+8px)] w-[272px] rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)]/95 backdrop-blur-xl shadow-[var(--shadow-popover)] p-2.5 z-50 select-none"
          >
            {/* Header + Architectural Grid Toggle */}
            <div className="flex items-center justify-between px-1 pb-2 mb-2 border-b border-[var(--surface-border-subtle)]">
              <span className="text-[11.5px] font-medium text-[var(--ink-primary)] tracking-tight">
                Appearance
              </span>
              <button
                type="button"
                onClick={toggleCanvas}
                role="switch"
                aria-checked={canvasMode === "textured"}
                className="inline-flex items-center gap-1.5 text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer"
                title="Toggle background drafting grid"
              >
                <span>Dot grid</span>
                <span
                  className={`w-6 h-3.5 rounded-full transition-colors relative flex items-center px-0.5 ${
                    canvasMode === "textured"
                      ? "bg-[var(--accent-primary)]"
                      : "bg-[var(--surface-muted)]"
                  }`}
                >
                  <span
                    className={`w-2.5 h-2.5 rounded-full bg-white shadow-xs transition-transform duration-150 ${
                      canvasMode === "textured" ? "translate-x-2.5" : "translate-x-0"
                    }`}
                  />
                </span>
              </button>
            </div>

            {/* 2x2 Miniature Live Theme Tile Grid */}
            <div className="grid grid-cols-2 gap-2">
              {THEMES.map((theme) => {
                const isSelected = theme.id === currentTheme;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={isSelected}
                    onClick={(e) => selectTheme(theme.id, e)}
                    className={`group rounded-xl p-1.5 text-left transition-all cursor-pointer border ${
                      isSelected
                        ? "border-[var(--accent-primary)] bg-[var(--accent-surface)]/55"
                        : "border-[var(--surface-border)] hover:border-[var(--brand-border)] bg-[var(--surface-elevated)]/40 hover:bg-[var(--surface-elevated)]/80"
                    }`}
                  >
                    {/* Miniature Campus Canvas + Schedule Card Preview */}
                    <div
                      className="relative h-12 rounded-lg overflow-hidden mb-1.5 border border-black/10 dark:border-white/10"
                      style={{ backgroundColor: theme.preview.canvas }}
                    >
                      {/* Horizon Light Field */}
                      <div
                        className="absolute inset-0"
                        style={{
                          background: `radial-gradient(ellipse 90% 70% at 50% 0%, ${theme.preview.glow}, transparent 80%)`,
                        }}
                      />
                      {/* Micro Drafting Grid */}
                      <div
                        className="absolute inset-0"
                        style={{
                          backgroundImage: `radial-gradient(circle, ${theme.preview.dot} 0.9px, transparent 0.9px)`,
                          backgroundSize: "8px 8px",
                        }}
                      />
                      {/* Miniature Schedule Card with 3px Accent Rail */}
                      <div
                        className="absolute left-2 right-2 bottom-1.5 h-5 rounded-md shadow-xs flex items-center gap-1.5 px-1.5 overflow-hidden border border-black/8 dark:border-white/10"
                        style={{ backgroundColor: theme.preview.card }}
                      >
                        <span
                          className="w-[2.5px] h-3 rounded-full shrink-0"
                          style={{ backgroundColor: theme.preview.accent }}
                        />
                        <span
                          className="h-1.5 w-8 rounded-full opacity-30"
                          style={{
                            backgroundColor:
                              theme.mode === "dark" ? "#FFFFFF" : "#111315",
                          }}
                        />
                      </div>
                      {isSelected && (
                        <span
                          className="absolute top-1 right-1 w-4 h-4 rounded-full flex items-center justify-center text-white shadow-xs"
                          style={{ backgroundColor: theme.preview.accent }}
                        >
                          <CheckIcon className="w-2.5 h-2.5" />
                        </span>
                      )}
                    </div>

                    {/* Theme Label */}
                    <div className="px-0.5">
                      <div className="text-[12px] font-medium text-[var(--ink-primary)] leading-tight">
                        {theme.name}
                      </div>
                      <div className="text-[10px] text-[var(--ink-muted)] leading-tight mt-0.5">
                        {theme.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

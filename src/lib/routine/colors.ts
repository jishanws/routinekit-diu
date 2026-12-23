/**
 * Deterministic course color assignments for RoutineKit's Swiss Academic Timetable.
 * Desaturated editorial hues (Teal, Slate-Blue, Ochre, Sage, Clay, Plum) used as
 * subtle 3px left identity rails across Agenda rows and Grid blocks.
 */

export interface CourseColorTheme {
  rail: string;       // Distinct 3px left accent rail
  bg: string;         // Ultra-subtle tint overlay
  border: string;     // Subtle tinted border
  text: string;       // Accent ink
  badgeBg: string;    // Soft badge fill
  badgeText: string;  // Badge ink
}

const PALETTE: CourseColorTheme[] = [
  {
    // Academic Teal
    rail: "#0F766E",
    bg: "rgba(15, 118, 110, 0.06)",
    border: "rgba(15, 118, 110, 0.22)",
    text: "#0F766E",
    badgeBg: "rgba(15, 118, 110, 0.10)",
    badgeText: "#0F766E",
  },
  {
    // Steel Blue
    rail: "#2563EB",
    bg: "rgba(37, 99, 235, 0.06)",
    border: "rgba(37, 99, 235, 0.22)",
    text: "#1D4ED8",
    badgeBg: "rgba(37, 99, 235, 0.10)",
    badgeText: "#1D4ED8",
  },
  {
    // Warm Ochre
    rail: "#D97706",
    bg: "rgba(217, 119, 6, 0.06)",
    border: "rgba(217, 119, 6, 0.22)",
    text: "#B45309",
    badgeBg: "rgba(217, 119, 6, 0.10)",
    badgeText: "#B45309",
  },
  {
    // Sage Emerald
    rail: "#059669",
    bg: "rgba(5, 150, 105, 0.06)",
    border: "rgba(5, 150, 105, 0.22)",
    text: "#047857",
    badgeBg: "rgba(5, 150, 105, 0.10)",
    badgeText: "#047857",
  },
  {
    // Muted Rose-Clay
    rail: "#BE123C",
    bg: "rgba(190, 18, 60, 0.05)",
    border: "rgba(190, 18, 60, 0.20)",
    text: "#9F1239",
    badgeBg: "rgba(190, 18, 60, 0.09)",
    badgeText: "#9F1239",
  },
  {
    // Deep Slate-Plum
    rail: "#7E22CE",
    bg: "rgba(126, 34, 206, 0.05)",
    border: "rgba(126, 34, 206, 0.20)",
    text: "#6B21A8",
    badgeBg: "rgba(126, 34, 206, 0.09)",
    badgeText: "#6B21A8",
  },
];

export function getCourseColor(courseCode: string): CourseColorTheme {
  const norm = courseCode.replace(/\s+/g, "").toUpperCase();
  let hash = 0;
  for (let i = 0; i < norm.length; i++) {
    hash = (hash << 5) - hash + norm.charCodeAt(i);
    hash |= 0;
  }
  const index = Math.abs(hash) % PALETTE.length;
  return PALETTE[index];
}

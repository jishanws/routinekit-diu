export type ThemeId = "studio" | "campus" | "midnight" | "library";

export type CanvasMode = "textured" | "plain";

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  subtitle: string;
  mode: "dark" | "light";
  /** Miniature preview colors [canvas, card, accent, glow] */
  preview: {
    canvas: string;
    card: string;
    accent: string;
    glowA: string;
    glowB: string;
  };
  themeColor: string;
}

export const THEMES: readonly ThemeDefinition[] = [
  {
    id: "studio",
    name: "Studio",
    subtitle: "Morning pine",
    mode: "light",
    preview: {
      canvas: "#F6F8F7",
      card: "#FFFFFF",
      accent: "#0F766E",
      glowA: "rgba(20, 184, 166, 0.32)",
      glowB: "rgba(56, 189, 248, 0.26)",
    },
    themeColor: "#F6F8F7",
  },
  {
    id: "campus",
    name: "Campus",
    subtitle: "Warm daylight",
    mode: "light",
    preview: {
      canvas: "#FAF6F0",
      card: "#FFFDF9",
      accent: "#C2410C",
      glowA: "rgba(251, 191, 36, 0.36)",
      glowB: "rgba(244, 114, 182, 0.24)",
    },
    themeColor: "#FAF6F0",
  },
  {
    id: "midnight",
    name: "Midnight",
    subtitle: "Nocturnal pine",
    mode: "dark",
    preview: {
      canvas: "#0B1014",
      card: "#121A20",
      accent: "#2DD4BF",
      glowA: "rgba(20, 184, 166, 0.38)",
      glowB: "rgba(56, 189, 248, 0.28)",
    },
    themeColor: "#0B1014",
  },
  {
    id: "library",
    name: "Library",
    subtitle: "Late-night study",
    mode: "dark",
    preview: {
      canvas: "#0E0D16",
      card: "#161524",
      accent: "#818CF8",
      glowA: "rgba(129, 140, 248, 0.40)",
      glowB: "rgba(192, 132, 252, 0.30)",
    },
    themeColor: "#0E0D16",
  },
] as const;

export const THEME_STORAGE_KEY = "routinekit_theme";
export const CANVAS_STORAGE_KEY = "routinekit_canvas";

const VALID_THEME_IDS = new Set<string>(THEMES.map((t) => t.id));

export function normalizeThemeId(raw: string | null | undefined): ThemeId | null {
  if (!raw) return null;
  if (raw === "dark" || raw === "everforest" || raw === "obsidian" || raw === "ristretto") {
    return "midnight";
  }
  if (raw === "light" || raw === "alabaster" || raw === "parchment") {
    return "studio";
  }
  if (VALID_THEME_IDS.has(raw)) return raw as ThemeId;
  return null;
}

export function getThemeDefinition(id: ThemeId): ThemeDefinition {
  return THEMES.find((t) => t.id === id) ?? THEMES[2];
}

export function resolveCurrentTheme(): ThemeId {
  if (typeof window === "undefined") return "midnight";
  const saved = normalizeThemeId(localStorage.getItem(THEME_STORAGE_KEY));
  if (saved) return saved;
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  return prefersDark ? "midnight" : "studio";
}

export function resolveCanvasMode(): CanvasMode {
  if (typeof window === "undefined") return "textured";
  return localStorage.getItem(CANVAS_STORAGE_KEY) === "plain" ? "plain" : "textured";
}

export function applyThemeToDocument(themeId: ThemeId, canvas?: CanvasMode) {
  if (typeof document === "undefined") return;
  const def = getThemeDefinition(themeId);
  const root = document.documentElement;
  root.setAttribute("data-theme", def.id);
  if (def.mode === "dark") {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
  if (canvas) {
    root.setAttribute("data-canvas", canvas);
  }
  const metaTheme =
    document.querySelector('meta[name="theme-color"]:not([media])') ||
    document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute("content", def.themeColor);
  }
}

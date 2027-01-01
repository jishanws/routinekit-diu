import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0D0F10" },
    { media: "(prefers-color-scheme: light)", color: "#F7F7F5" },
  ],
};

export const metadata: Metadata = {
  title: "RoutineKit · DIU Timetable & Routine Planner",
  description:
    "Verified weekly class timetable, empty room finder, faculty directory, and course explorer for DIU CSE, EEE & SWE students.",
  manifest: "/manifest.json",
  openGraph: {
    title: "RoutineKit · DIU Timetable & Routine Planner",
    description:
      "Turn official DIU CSE, EEE & SWE routines into your personal weekly timetable, find free rooms live, and explore faculty & courses.",
    type: "website",
    siteName: "RoutineKit",
  },
  twitter: {
    card: "summary",
    title: "RoutineKit · DIU Timetable & Routine Planner",
    description:
      "Personal DIU class timetable, live empty room finder, faculty directory & course explorer.",
  },
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "RoutineKit",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      suppressHydrationWarning
    >
      <head>
        <Script
          id="theme-init"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var raw = localStorage.getItem("routinekit_theme");
                  var prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
                  var map = { dark: "midnight", light: "studio", everforest: "midnight", obsidian: "midnight", ristretto: "midnight", alabaster: "studio", parchment: "campus" };
                  var valid = { studio: 1, campus: 1, midnight: 1, library: 1 };
                  var theme = (raw && map[raw]) || (raw && valid[raw] ? raw : (prefersDark ? "midnight" : "studio"));
                  var isDark = theme === "midnight" || theme === "library";
                  document.documentElement.setAttribute("data-theme", theme);
                  if (isDark) {
                    document.documentElement.classList.add("dark");
                  } else {
                    document.documentElement.classList.remove("dark");
                  }
                  var canvas = localStorage.getItem("routinekit_canvas") === "plain" ? "plain" : "textured";
                  document.documentElement.setAttribute("data-canvas", canvas);
                } catch (e) {}
              })();
            `,
          }}
        />
        <Script
          id="sw-register"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              if ("serviceWorker" in navigator) {
                if (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1") {
                  navigator.serviceWorker.getRegistrations().then(function(regs) {
                    for (var r of regs) { r.unregister(); }
                  });
                  if ("caches" in window) {
                    caches.keys().then(function(names) {
                      for (var n of names) { caches.delete(n); }
                    });
                  }
                } else {
                  window.addEventListener("load", function() {
                    navigator.serviceWorker.register("/sw.js").catch(function(e) {
                      console.debug("ServiceWorker registration skipped:", e);
                    });
                  });
                }
              }
            `,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col relative selection:bg-[var(--brand-accent-surface)] selection:text-[var(--brand-primary)]">
        {/* RoutineKit Architectural Campus Canvas */}
        <div className="campus-canvas" aria-hidden="true" />

        {/* App Root Content */}
        <div className="relative z-10 flex flex-col flex-1">
          {children}
        </div>

        {/* Global Stacked Sonner Toasts */}
        <Toaster
          position="bottom-right"
          theme="system"
          closeButton
          toastOptions={{
            duration: 3500,
            className: "!font-sans !text-xs !shadow-lg !rounded-xl !border-[var(--surface-border)]",
          }}
        />
      </body>
    </html>
  );
}

"use client";

import { useEffect, useState } from "react";
import { PublishedRoutine } from "@/types/routine";
import { fetchPublishedRoutine, getCachedRoutine } from "@/lib/routine/loader";
import { DepartmentCode, normalizeDepartmentCode } from "@/lib/routine/departments";
import { loadSavedSetup } from "@/lib/storage/setupStore";
import AppShell from "@/components/layout/AppShell";
import RoomsExplorer from "@/components/rooms/RoomsExplorer";

export default function RoomsPage() {
  const [department, setDepartment] = useState<DepartmentCode>("CSE");
  const [routine, setRoutine] = useState<PublishedRoutine | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState<boolean>(false);

  // Hydrate initial department from saved student setup asynchronously
  useEffect(() => {
    let isMounted = true;
    Promise.resolve().then(() => {
      if (!isMounted) return;
      const saved = loadSavedSetup();
      const initialDept = normalizeDepartmentCode(saved?.department);
      setDepartment(initialDept);
    });
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const updateOnlineStatus = () => {
      setIsOffline(typeof navigator !== "undefined" && !navigator.onLine);
    };
    updateOnlineStatus();
    window.addEventListener("online", updateOnlineStatus);
    window.addEventListener("offline", updateOnlineStatus);

    const cached = getCachedRoutine(department);

    // 1. Instant 0ms cache hydration for selected department
    Promise.resolve().then(() => {
      if (!isMounted) return;
      if (cached) {
        setRoutine(cached);
        setLoading(false);
        setError(null);
      } else {
        setLoading(true);
      }
    });

    // 2. Network refresh
    async function load() {
      try {
        const data = await fetchPublishedRoutine(department);
        if (!isMounted) return;
        setRoutine(data);
        setError(null);
      } catch (err: unknown) {
        if (!isMounted) return;
        if (!cached) {
          setError(err instanceof Error ? err.message : `Failed to load ${department} routine data`);
        } else {
          setIsOffline(true);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    load();

    return () => {
      isMounted = false;
      window.removeEventListener("online", updateOnlineStatus);
      window.removeEventListener("offline", updateOnlineStatus);
    };
  }, [department]);

  return (
    <AppShell activeSection="rooms" routine={routine} isOffline={isOffline}>
      {loading && !routine ? (
        <div className="max-w-3xl mx-auto flex flex-col items-center justify-center py-24 text-center bg-[var(--surface-card)] rounded-2xl border border-[var(--surface-border)]">
          <div className="w-7 h-7 border-2 border-[var(--accent-primary)] border-t-transparent rounded-full animate-spin mb-3.5" />
          <h3 className="text-sm font-medium text-[var(--ink-primary)]">
            Loading {department} rooms…
          </h3>
          <p className="text-xs text-[var(--ink-muted)] mt-1">
            Checking verified DIU {department} room schedules
          </p>
        </div>
      ) : error ? (
        <div className="max-w-3xl mx-auto p-8 bg-[var(--surface-card)] border border-[var(--status-conflict-border)] rounded-2xl text-center">
          <p className="text-sm font-medium text-[var(--status-conflict)]">
            Unable to load {department} routine dataset
          </p>
          <p className="text-xs text-[var(--ink-muted)] mt-1">{error}</p>
        </div>
      ) : routine ? (
        <RoomsExplorer
          key={department}
          routine={routine}
          department={department}
          onDepartmentChange={setDepartment}
        />
      ) : null}
    </AppShell>
  );
}

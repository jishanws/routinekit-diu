"use client";

import { useEffect, useState } from "react";
import { PublishedRoutine, PublishedTeachersDirectory } from "@/types/routine";
import {
  fetchDepartmentTeachers,
  fetchPublishedRoutine,
  getCachedRoutine,
  getCachedTeachers,
} from "@/lib/routine/loader";
import { DepartmentCode, normalizeDepartmentCode } from "@/lib/routine/departments";
import { loadSavedSetup } from "@/lib/storage/setupStore";
import AppShell from "@/components/layout/AppShell";
import TeachersExplorer from "@/components/teachers/TeachersExplorer";

export default function TeachersPage() {
  const [department, setDepartment] = useState<DepartmentCode>("CSE");
  const [routine, setRoutine] = useState<PublishedRoutine | null>(null);
  const [teachersDir, setTeachersDir] = useState<PublishedTeachersDirectory | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState<boolean>(false);

  // Hydrate initial department from saved student setup asynchronously
  useEffect(() => {
    let isMounted = true;
    Promise.resolve().then(() => {
      if (!isMounted) return;
      const saved = loadSavedSetup();
      setDepartment(normalizeDepartmentCode(saved?.department));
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

    const cachedRoutine = getCachedRoutine(department);
    const cachedTeachers = getCachedTeachers(department);

    Promise.resolve().then(() => {
      if (!isMounted) return;
      if (cachedRoutine) {
        setRoutine(cachedRoutine);
        setTeachersDir(cachedTeachers);
        setLoading(false);
        setError(null);
      } else {
        setLoading(true);
      }
    });

    async function load() {
      try {
        const [routineData, teacherData] = await Promise.all([
          fetchPublishedRoutine(department),
          fetchDepartmentTeachers(department),
        ]);
        if (!isMounted) return;
        setRoutine(routineData);
        setTeachersDir(teacherData);
        setError(null);
      } catch (err: unknown) {
        if (!isMounted) return;
        if (!cachedRoutine) {
          setError(err instanceof Error ? err.message : `Failed to load ${department} teachers`);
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
    <AppShell activeSection="teachers" routine={routine} isOffline={isOffline}>
      {loading && !routine ? (
        <div className="max-w-3xl mx-auto flex flex-col items-center justify-center py-24 text-center bg-[var(--surface-card)] rounded-2xl border border-[var(--surface-border)]">
          <div className="w-7 h-7 border-2 border-[var(--accent-primary)] border-t-transparent rounded-full animate-spin mb-3.5" />
          <h3 className="text-sm font-medium text-[var(--ink-primary)]">
            Loading {department} faculty…
          </h3>
          <p className="text-xs text-[var(--ink-muted)] mt-1">
            Preparing verified DIU {department} teacher schedules
          </p>
        </div>
      ) : error ? (
        <div className="max-w-3xl mx-auto p-8 bg-[var(--surface-card)] border border-[var(--status-conflict-border)] rounded-2xl text-center">
          <p className="text-sm font-medium text-[var(--status-conflict)]">
            Unable to load {department} faculty directory
          </p>
          <p className="text-xs text-[var(--ink-muted)] mt-1">{error}</p>
        </div>
      ) : routine ? (
        <TeachersExplorer
          key={department}
          routine={routine}
          profiles={teachersDir?.teachers}
          department={department}
          onDepartmentChange={setDepartment}
        />
      ) : null}
    </AppShell>
  );
}

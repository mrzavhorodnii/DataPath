"use client";

import { useEffect } from "react";
import { STORAGE_KEY, migrateLessonIds, useProgress, type InterviewVerdict } from "@/lib/progress/store";

/** Раніше позначки банку запитань і чек-листів зберігалися в окремих ключах localStorage — переносимо їх у загальний прогрес. */
const LEGACY_INTERVIEW = "datapath:interview:v1";
const LEGACY_CHECKLIST = "datapath:checklist:v1";

function readLegacy<T>(key: string): Record<string, T> | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const value = JSON.parse(raw) as unknown;
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, T>) : null;
  } catch {
    return null;
  }
}

function migrateLegacy() {
  // Уроки, що переїхали на нову адресу, забирають свій прогрес.
  const state = useProgress.getState();
  const moved = migrateLessonIds(state);
  if (moved !== state) useProgress.setState(moved);

  const interview = readLegacy<InterviewVerdict>(LEGACY_INTERVIEW);
  const checklist = readLegacy<boolean>(LEGACY_CHECKLIST);
  if (!interview && !checklist) return;
  useProgress.setState((s) => ({
    interview: {
      ...Object.fromEntries(Object.entries(interview ?? {}).filter(([, v]) => v === "known" || v === "unknown")),
      ...s.interview,
    },
    checklist: {
      ...Object.fromEntries(Object.entries(checklist ?? {}).filter(([, v]) => v === true)),
      ...s.checklist,
    },
  }));
  try {
    window.localStorage.removeItem(LEGACY_INTERVIEW);
    window.localStorage.removeItem(LEGACY_CHECKLIST);
  } catch {
    /* сховище недоступне: перенесення повториться при наступному відкритті */
  }
}

/** Читає прогрес із localStorage після гідратації та синхронізує вкладки. */
export function ProgressProvider() {
  useEffect(() => {
    void useProgress.persist.rehydrate()?.then(migrateLegacy);
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) void useProgress.persist.rehydrate();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  return null;
}

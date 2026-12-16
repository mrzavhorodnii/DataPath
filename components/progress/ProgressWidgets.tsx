"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Check, Download, Upload } from "lucide-react";
import { useHydrated, useProgress } from "@/lib/progress/store";
import { lessonProgress } from "@/lib/progress/completion";
import { cn } from "@/lib/utils";

export interface ProgressModuleItem {
  slug: string;
  number: number;
  title: string;
  lessonIds: string[];
}

/** Кружечок-позначка: заповнений, якщо урок пройдено. */
export function CompletionMark({ lessonId, className }: { lessonId: string; className?: string }) {
  const hydrated = useHydrated();
  const done = useProgress((s) => Boolean(s.completed[lessonId]));
  const isDone = hydrated && done;
  return (
    <span
      className={cn(
        "flex size-5 shrink-0 items-center justify-center rounded-full border",
        isDone ? "border-accent bg-accent text-bg" : "border-border-strong",
        className,
      )}
    >
      {isDone && <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />}
      <span className="sr-only">{isDone ? "Урок пройдено" : "Урок не пройдено"}</span>
    </span>
  );
}

function useCompletion(lessonIds: string[]) {
  const hydrated = useHydrated();
  const completed = useProgress((s) => s.completed);
  return lessonProgress(lessonIds, hydrated ? completed : {});
}

/** Статус прогресу в шапці: за наведенням (або кліком) показує прогрес за кожним курсом і експорт/імпорт JSON. */
export function CourseBadge({ modules }: { modules: ProgressModuleItem[] }) {
  const allLessonIds = useMemo(() => modules.flatMap((m) => m.lessonIds), [modules]);
  const { done, total, pct } = useCompletion(allLessonIds);
  const hydrated = useHydrated();
  const completed = useProgress((s) => s.completed);
  const exportData = useProgress((s) => s.exportData);
  const importData = useProgress((s) => s.importData);

  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelClose = () => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  };

  const handleEnter = () => {
    cancelClose();
    setOpen(true);
  };

  const handleLeave = () => {
    cancelClose();
    closeTimer.current = setTimeout(() => setOpen(false), 160);
  };

  useEffect(() => () => cancelClose(), []);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const download = () => {
    const blob = new Blob([exportData()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `datapath-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage({ tone: "ok", text: "JSON збережено." });
  };

  const onImport = async (file: File | undefined) => {
    if (!file) return;
    const result = importData(await file.text());
    setMessage(result.ok ? { tone: "ok", text: "Прогрес завантажено." } : { tone: "error", text: result.error });
    setOpen(true);
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <div ref={rootRef} className="relative" onMouseEnter={handleEnter} onMouseLeave={handleLeave}>
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={`Пройдено ${pct}% курсу`}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-semibold tabular-nums hover:bg-surface-2",
          open && "bg-surface-2",
        )}
      >
        <span className="h-1.5 w-16 overflow-hidden rounded-full bg-surface-2 lg:hidden xl:block">
          <span className="block h-full rounded-full bg-brand transition-all" style={{ width: `${pct}%` }} />
        </span>
        {pct}%
      </button>

      {/* Прихований input винесено за межі умовного поповера, щоб системний діалог вибору файлу завжди передавав onChange. */}
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => void onImport(e.target.files?.[0])}
      />

      {open && (
        <div className="absolute right-0 top-full z-50 w-80 max-w-[calc(100vw-2rem)] pt-2">
          <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl">
            <div className="flex items-baseline justify-between border-b border-border px-4 py-3">
              <p className="text-sm font-semibold">Прогрес за курсами</p>
              <span className="text-xs tabular-nums text-muted">
                {done}/{total} · {pct}%
              </span>
            </div>

            <ul className="divide-y divide-border/60 px-2 py-1.5">
              {modules.map((m) => {
                const p = lessonProgress(m.lessonIds, hydrated ? completed : {});
                return (
                  <li key={m.slug} data-module={m.slug}>
                    <Link
                      href={`/${m.slug}`}
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-2.5 rounded-lg px-2 py-2 hover:bg-surface-2"
                    >
                      <span
                        className="flex size-6 shrink-0 items-center justify-center rounded-md bg-accent-soft text-xs font-bold text-accent"
                        aria-hidden="true"
                      >
                        {m.number}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2 text-xs">
                          <span className="truncate font-medium text-fg">{m.title}</span>
                          <span className="shrink-0 tabular-nums text-muted">{p.pct}%</span>
                        </span>
                        <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-surface-2">
                          <span className="block h-full rounded-full bg-accent transition-all" style={{ width: `${p.pct}%` }} />
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>

            <div className="border-t border-border bg-surface-2/50 px-3 py-2.5">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={download}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium hover:bg-surface-2"
                >
                  <Download className="size-3.5" aria-hidden="true" />
                  Експорт JSON
                </button>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium hover:bg-surface-2"
                >
                  <Upload className="size-3.5" aria-hidden="true" />
                  Імпорт JSON
                </button>
              </div>
              {message && (
                <p
                  role="status"
                  className={cn(
                    "mt-2 text-center text-xs",
                    message.tone === "ok" ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400",
                  )}
                >
                  {message.text}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Смужка прогресу за набором уроків. */
export function LessonsProgress({
  lessonIds,
  showLabel = true,
  hideWhenEmpty = false,
  className,
}: {
  lessonIds: string[];
  showLabel?: boolean;
  hideWhenEmpty?: boolean;
  className?: string;
}) {
  const { done, total, pct } = useCompletion(lessonIds);
  if (hideWhenEmpty && done === 0) return null;

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div
        className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2"
        role="progressbar"
        aria-label="Прогрес"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
      >
        <div className="animate-bar h-full rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} />
      </div>
      {showLabel && (
        <span className="text-xs tabular-nums text-muted">
          {pct}%
        </span>
      )}
    </div>
  );
}

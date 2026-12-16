"use client";

import { useEffect, useRef, useState } from "react";
import { Dices, Pause, Play } from "lucide-react";
import type { Exercise, TrainerKind } from "@/lib/exercises/types";
import { ExcelExerciseView, PandasExerciseView, SqlExerciseView } from "@/components/mdx/lazy";
import { useHydrated, useProgress } from "@/lib/progress/store";
import { cn } from "@/lib/utils";
import { withBase } from "@/lib/base-path";

/** Час на завдання за рівнем. */
const MINUTES: Record<TrainerKind, Record<1 | 2 | 3, number>> = {
  sql: { 1: 10, 2: 20, 3: 30 },
  python: { 1: 10, 2: 20, 3: 30 },
  excel: { 1: 5, 2: 10, 3: 15 },
  sheets: { 1: 5, 2: 10, 3: 15 },
};
const LEVEL_NAME = { 1: "Легка", 2: "Середня", 3: "Складна" } as const;

function View({ exercise }: { exercise: Exercise }) {
  if (exercise.type === "sql") return <SqlExerciseView exercise={exercise} />;
  if (exercise.type === "python") return <PandasExerciseView exercise={exercise} />;
  return <ExcelExerciseView exercise={exercise} />;
}

const chip = (on: boolean) => cn("rounded-lg border px-2.5 py-1 text-sm", on ? "border-accent bg-accent text-bg font-semibold" : "border-border bg-surface hover:bg-surface-2");

/** Live-coding: випадкове завдання з реальних співбесід із таймером під рівень складності. */
export default function LiveCoding({ kind }: { kind: TrainerKind }) {
  const hydrated = useHydrated();
  const tried = useProgress((s) => s.exercises);
  const [all, setAll] = useState<Exercise[] | null>(null);
  const [error, setError] = useState(false);
  const [level, setLevel] = useState<1 | 2 | 3>(kind === "excel" || kind === "sheets" ? 1 : 2);
  const [onlyNew, setOnlyNew] = useState(true);
  const [note, setNote] = useState("");
  const [active, setActive] = useState<Exercise | null>(null);
  const [left, setLeft] = useState(0);
  const [running, setRunning] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    fetch(withBase(`/exercises/${kind}.json`))
      .then((r) => (r.ok ? (r.json() as Promise<Exercise[]>) : Promise.reject(new Error(String(r.status)))))
      .then((list) => setAll(list.filter((e) => e.interview)))
      .catch(() => setError(true));
  }, [kind]);

  const stop = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setRunning(false);
  };
  useEffect(() => stop, []);

  const resume = () => {
    if (timer.current) clearInterval(timer.current);
    setRunning(true);
    timer.current = setInterval(() => setLeft((v) => v - 1), 1000);
  };

  const run = (seconds: number) => {
    if (timer.current) clearInterval(timer.current);
    setRunning(true);
    timer.current = setInterval(() => setLeft((v) => v - 1), 1000);
    setLeft(seconds);
  };

  // «Нове» завдання — те, за яке ще не бралися: жодної перевірки ні в уроці, ні в тренажері.
  const isNew = (e: Exercise) => !hydrated || !tried[e.id];
  const pool = (all ?? []).filter((e) => e.level === level && e.id !== active?.id);
  const freshPool = pool.filter(isNew);

  const draw = () => {
    if (!all) return;
    let from = onlyNew ? freshPool : pool;
    let message = "";
    if (onlyNew && !freshPool.length && pool.length) {
      from = pool;
      message = "Нові завдання цього рівня закінчилися — показую ті, за які ви вже бралися.";
    }
    if (!from.length) {
      from = all.filter((e) => e.id !== active?.id);
      message = "Завдань цього рівня більше немає — показую завдання іншого рівня.";
    }
    if (!from.length) return;
    const next = from[Math.floor(Math.random() * from.length)];
    setNote(message);
    setActive(next);
    run(MINUTES[kind][next.level] * 60);
  };

  if (error) return <p className="mt-6 text-sm text-red-600 dark:text-red-400">Не вдалося завантажити завдання. Оновіть сторінку.</p>;
  if (!all) return <div className="mt-6 h-40 animate-pulse rounded-xl border border-border bg-surface" role="status" aria-label="Завантажую завдання" />;

  const over = left < 0;
  const abs = Math.abs(left);
  const clock = `${over ? "−" : ""}${Math.floor(abs / 60)}:${String(abs % 60).padStart(2, "0")}`;
  const levelCount = (l: 1 | 2 | 3) => all.filter((e) => e.level === l && (!onlyNew || isNew(e))).length;

  return (
    <div className="not-prose my-8">
      <div className="rounded-xl border border-border bg-surface p-4">
        <div className="flex flex-wrap items-center gap-2">
          {([1, 2, 3] as const).map((l) => (
            <button key={l} type="button" aria-pressed={level === l} onClick={() => setLevel(l)} className={chip(level === l)}>
              {LEVEL_NAME[l]} · {MINUTES[kind][l]} хв <span className="opacity-70">({levelCount(l)})</span>
            </button>
          ))}
          <button type="button" onClick={draw} className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-bg hover:opacity-90">
            <Dices className="size-4" aria-hidden="true" />
            {active ? "Інше завдання" : "Взяти завдання"}
          </button>
          {active && (
            <>
              <span className={cn("ml-auto rounded px-2.5 py-1 font-mono text-base", over ? "bg-red-500/20 text-red-600 dark:text-red-400" : "bg-surface-2")} role="timer" aria-label="Таймер">
                {clock}
              </span>
              <button type="button" onClick={() => (running ? stop() : resume())} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-sm hover:bg-surface-2" aria-label={running ? "Пауза" : "Продовжити"}>
                {running ? <Pause className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
              </button>
            </>
          )}
        </div>
        <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" checked={onlyNew} onChange={(e) => setOnlyNew(e.target.checked)} className="size-4 accent-[var(--accent)]" />
          Лише нові для мене — завдання без моїх спроб
        </label>
        <p className="mt-2 text-xs text-muted">
          Умови завдань — як на реальних співбесідах. У дужках — скільки завдань рівня доступно. Не підглядайте в підказки до завершення таймера: на співбесіді їх не буде. Прострочений час показується зі знаком мінус — тренуйтеся вкладатися.
        </p>
        {note && <p className="mt-2 text-xs text-muted" role="status">{note}</p>}
      </div>
      {active && (
        <div key={active.id}>
          <View exercise={active} />
        </div>
      )}
    </div>
  );
}

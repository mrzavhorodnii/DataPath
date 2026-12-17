"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Dices, Search, SkipForward } from "lucide-react";
import { hasDualMode, type Exercise, type TrainerExercise, type TrainerKind } from "@/lib/exercises/types";
import { useHydrated, useProgress } from "@/lib/progress/store";
import { cn } from "@/lib/utils";
import { DualExerciseView, ExcelExerciseView, PandasExerciseView, SqlExerciseView } from "@/components/mdx/lazy";
import { withBase } from "@/lib/base-path";

const LEVEL_LABEL = { 1: "Легкі", 2: "Середні", 3: "Складні" } as const;

function ExerciseView({ exercise }: { exercise: Exercise }) {
  if (hasDualMode(exercise)) return <DualExerciseView exercise={exercise} />;
  if (exercise.type === "sql") return <SqlExerciseView exercise={exercise} />;
  if (exercise.type === "python") return <PandasExerciseView exercise={exercise} />;
  return <ExcelExerciseView exercise={exercise} />;
}

/** Банк завдань для тренування: фільтри за складністю, темою та статусом, перехід до випадкового й наступного завдання. */
export default function ExerciseTrainer({ kind }: { kind: TrainerKind }) {
  const hydrated = useHydrated();
  const solvedMap = useProgress((s) => s.exercises);
  const completed = useProgress((s) => s.completed);
  const quizzes = useProgress((s) => s.quizzes);
  const [all, setAll] = useState<TrainerExercise[] | null>(null);
  const [error, setError] = useState(false);
  const [level, setLevel] = useState<number | null>(null);
  const [topic, setTopic] = useState("");
  const [interview, setInterview] = useState(false);
  const [unsolved, setUnsolved] = useState(false);
  const [passedOnly, setPassedOnly] = useState(false);
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    fetch(withBase(`/exercises/${kind}.json`))
      .then((r) => (r.ok ? (r.json() as Promise<TrainerExercise[]>) : Promise.reject(new Error(String(r.status)))))
      .then((list) => {
        setAll(list);
        setActiveId(list[0]?.id ?? null);
      })
      .catch(() => setError(true));
  }, [kind]);

  const isSolved = (id: string) => hydrated && Boolean(solvedMap[id]?.solved);

  // Урок пройдено, якщо його позначено або за ним складено квіз.
  const passed = useMemo(
    () => new Set([...Object.keys(completed), ...Object.keys(quizzes).map((k) => k.split("#")[0])]),
    [completed, quizzes],
  );

  const topics = useMemo(() => [...new Set((all ?? []).map((e) => e.topic ?? "Без теми"))].sort((a, b) => a.localeCompare(b, "uk")), [all]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (all ?? []).filter((e) => {
      if (level && e.level !== level) return false;
      if (topic && (e.topic ?? "Без теми") !== topic) return false;
      if (interview && !e.interview) return false;
      if (unsolved && isSolved(e.id)) return false;
      if (passedOnly && hydrated && e.gate && !passed.has(e.gate)) return false;
      return !q || e.title.toLowerCase().includes(q) || e.statement.toLowerCase().includes(q);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, level, topic, interview, unsolved, passedOnly, passed, query, solvedMap, hydrated]);

  const active = all?.find((e) => e.id === activeId) ?? null;
  const solvedCount = (all ?? []).filter((e) => isSolved(e.id)).length;

  const pick = (id: string) => setActiveId(id);
  const next = () => {
    const i = list.findIndex((e) => e.id === activeId);
    const target = list[(i + 1) % Math.max(list.length, 1)];
    if (target) pick(target.id);
  };
  const random = () => {
    const pool = list.filter((e) => e.id !== activeId);
    if (pool.length) pick(pool[Math.floor(Math.random() * pool.length)].id);
  };

  if (error) return <p className="mt-6 text-sm text-red-600 dark:text-red-400">Не вдалося завантажити банк завдань. Оновіть сторінку.</p>;
  if (!all) return <div className="mt-6 h-64 animate-pulse rounded-xl border border-border bg-surface" role="status" aria-label="Завантажую завдання" />;

  const chip = (on: boolean) => cn("rounded-lg border px-2.5 py-1 text-sm", on ? "border-accent bg-accent text-bg font-semibold" : "border-border bg-surface hover:bg-surface-2");

  return (
    <div className="mt-6">
      <div className="rounded-xl border border-border bg-surface p-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <p className="font-semibold">
            Усього завдань: {all.length} · розв’язано: <span className="text-accent">{solvedCount}</span>
          </p>
          <p className="text-muted">У списку за фільтрами: {list.length}</p>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" className={chip(level === null)} onClick={() => setLevel(null)}>
            Будь-яка складність
          </button>
          {([1, 2, 3] as const).map((l) => (
            <button key={l} type="button" className={chip(level === l)} aria-pressed={level === l} onClick={() => setLevel(level === l ? null : l)}>
              {LEVEL_LABEL[l]}
            </button>
          ))}
          <label className="ml-auto flex items-center gap-2 text-sm">
            <span className="text-muted">Тема</span>
            <select value={topic} onChange={(e) => setTopic(e.target.value)} className="max-w-[16rem] rounded-lg border border-border bg-surface px-2 py-1.5 text-sm">
              <option value="">Усі теми</option>
              {topics.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <div className="relative min-w-[12rem] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Пошук за умовою…"
              aria-label="Пошук завдань"
              className="h-9 w-full rounded-lg border border-border bg-surface pl-8 pr-2 text-sm outline-none focus:border-accent"
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={interview} onChange={(e) => setInterview(e.target.checked)} className="size-4 accent-accent" />З співбесід
          </label>
          <label className="flex items-center gap-2 text-sm" title="Завдання з пройдених уроків і завдання банку, для яких пройдено все потрібне">
            <input type="checkbox" checked={passedOnly} onChange={(e) => setPassedOnly(e.target.checked)} className="size-4 accent-accent" />
            Лише пройдені теми
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={unsolved} onChange={(e) => setUnsolved(e.target.checked)} className="size-4 accent-accent" />
            Лише нерозв’язані
          </label>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[19rem_minmax(0,1fr)]">
        <ul className="max-h-[32rem] divide-y divide-border overflow-y-auto rounded-xl border border-border bg-surface lg:max-h-[48rem]" aria-label="Список завдань">
          {list.length === 0 && <li className="p-4 text-sm text-muted">Немає завдань за обраними фільтрами.</li>}
          {list.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                onClick={() => pick(e.id)}
                aria-current={e.id === activeId}
                className={cn("flex w-full items-start gap-2.5 px-3 py-2.5 text-left hover:bg-surface-2", e.id === activeId && "bg-accent-soft/60")}
              >
                <span
                  className={cn("mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border", isSolved(e.id) ? "border-accent bg-accent text-bg" : "border-border-strong")}
                >
                  {isSolved(e.id) && <Check className="size-3" strokeWidth={3} aria-hidden="true" />}
                  <span className="sr-only">{isSolved(e.id) ? "Розв’язано" : "Не розв’язано"}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium leading-snug">{e.title}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted">
                    <span>{"●".repeat(e.level)}{"○".repeat(3 - e.level)}</span>
                    {e.topic && <span className="truncate">{e.topic}</span>}
                    {e.interview && <span className="font-medium text-brand">співбесіда</span>}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={random} disabled={list.length < 2} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm font-medium hover:bg-surface-2 disabled:opacity-40">
              <Dices className="size-4" aria-hidden="true" />
              Випадкова
            </button>
            <button type="button" onClick={next} disabled={list.length < 2} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm font-medium hover:bg-surface-2 disabled:opacity-40">
              <SkipForward className="size-4" aria-hidden="true" />
              Наступна
            </button>
          </div>
          {active ? (
            <div key={active.id}>
              <ExerciseView exercise={active} />
            </div>
          ) : (
            <p className="mt-6 text-sm text-muted">Оберіть завдання у списку.</p>
          )}
        </div>
      </div>
    </div>
  );
}

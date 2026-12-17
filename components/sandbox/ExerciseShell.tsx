"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { CheckCircle2, Eye, Lightbulb, Target, XCircle } from "lucide-react";
import { InlineText } from "@/components/interactive/InlineText";
import { EXERCISE_LEVEL_LABEL, type Exercise } from "@/lib/exercises/types";
import { useHydrated, useProgress } from "@/lib/progress/store";
import { cn } from "@/lib/utils";
import { celebrate } from "@/lib/celebrate";
import { useExamMode } from "./ExamContext";

export interface Verdict {
  ok: boolean;
  message: string;
}

interface ExerciseShellProps {
  exercise: Pick<Exercise, "id" | "level" | "title" | "statement" | "hints" | "explanation"> & { interview?: boolean };
  /** Спроб перевірки в цьому сеансі сторінки. */
  sessionAttempts: number;
  verdict: Verdict | null;
  /** Еталонний розв’язок для показу. */
  solution: string;
  /** Другий розв’язок іншим способом: показується під еталоном. */
  altSolution?: string;
  /** Перемикач режиму розв’язку (наприклад, Python (Pandas) / SQL (PostgreSQL)). */
  modeSwitcher?: ReactNode;
  children: ReactNode;
}

const LEVEL_COLOR = { 1: "bg-emerald-500", 2: "bg-amber-500", 3: "bg-red-500" } as const;

/** Спільна рамка завдання: умова, підказки в три кроки, вердикт і розбір після спроби. */
export function ExerciseShell({ exercise, sessionAttempts, verdict, solution, altSolution, modeSwitcher, children }: ExerciseShellProps) {
  const hydrated = useHydrated();
  const stored = useProgress((s) => s.exercises[exercise.id]);
  const [hintsShown, setHintsShown] = useState(0);
  const [showSolution, setShowSolution] = useState(false);
  const exam = useExamMode();
  const examActive = Boolean(exam?.active);
  const verdictBox = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (verdict) exam?.report(exercise.id, verdict.ok);
    if (verdict?.ok) requestAnimationFrame(() => celebrate(verdictBox.current));
    // Повідомляємо тільки про нову перевірку, а не про зміну контексту.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verdict]);

  const solved = hydrated && Boolean(stored?.solved);
  const attempted = sessionAttempts > 0 || (hydrated && (stored?.attempts ?? 0) > 0);
  const paragraphs = exercise.statement.split(/\n{2,}/);

  return (
    <section className="reveal not-prose my-8 rounded-xl border border-border bg-surface" aria-label={`Завдання: ${exercise.title}`}>
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border px-5 py-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-accent">
          <Target className="size-3.5" aria-hidden="true" />
          Завдання
        </span>
        <span className="inline-flex items-center gap-1.5 text-xs text-muted">
          <span className={cn("size-2 rounded-full", LEVEL_COLOR[exercise.level])} aria-hidden="true" />
          {EXERCISE_LEVEL_LABEL[exercise.level]}
        </span>
        {"interview" in exercise && exercise.interview && (
          <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[0.7rem] font-semibold text-sky-700 dark:text-sky-300">З співбесід</span>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {modeSwitcher}
          {solved && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="size-4" aria-hidden="true" />
              Розв’язано
            </span>
          )}
        </div>
      </header>

      <div className="space-y-4 px-5 py-4">
        <h3 className="text-base font-semibold">{exercise.title}</h3>
        <div className="space-y-2 text-[0.9375rem] leading-relaxed">
          {paragraphs.map((p, i) => (
            <p key={i}>
              <InlineText text={p} />
            </p>
          ))}
        </div>

        {children}

        {verdict && (
          <div
            ref={verdictBox}
            role="status"
            className={cn(
              "animate-pop flex gap-3 rounded-lg border p-4 text-sm leading-relaxed",
              verdict.ok ? "border-emerald-500/40 bg-emerald-500/10" : "border-red-500/40 bg-red-500/10",
            )}
          >
            {verdict.ok ? (
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            ) : (
              <XCircle className="mt-0.5 size-5 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
            )}
            <div>
              <p className="font-semibold">{verdict.ok ? "Правильно!" : "Поки не збігається"}</p>
              <p className="mt-0.5">{verdict.message}</p>
            </div>
          </div>
        )}

        {examActive && <p className="text-xs text-muted">Триває тест: підказки й розв’язок відкриються після його завершення.</p>}

        {!examActive && hintsShown > 0 && (
          <ol className="space-y-2 text-sm">
            {exercise.hints.slice(0, hintsShown).map((h, i) => (
              <li key={i} className="flex gap-2.5 rounded-lg bg-amber-500/10 px-3 py-2">
                <Lightbulb className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <span>
                  <span className="font-semibold">Підказка {i + 1}. </span>
                  <InlineText text={h} />
                </span>
              </li>
            ))}
          </ol>
        )}

        <div className={cn("flex flex-wrap gap-2", examActive && "hidden")}>
          {hintsShown < 3 && (
            <button
              type="button"
              onClick={() => setHintsShown((n) => n + 1)}
              className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm font-medium hover:bg-surface-2"
            >
              <Lightbulb className="size-4" aria-hidden="true" />
              Підказка {hintsShown + 1} з 3
            </button>
          )}
          {!showSolution && (
            <button
              type="button"
              disabled={!attempted}
              onClick={() => setShowSolution(true)}
              title={attempted ? undefined : "Спершу спробуйте розв’язати і натисніть «Перевірити»"}
              className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm font-medium hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Eye className="size-4" aria-hidden="true" />
              Показати розв’язок
            </button>
          )}
        </div>
        {!examActive && !attempted && !showSolution && <p className="-mt-2 text-xs text-muted">Розв’язок відкриється після першої перевірки.</p>}

        {!examActive && showSolution && (
          <div className="space-y-3 border-t border-border pt-4">
            <p className="text-sm font-semibold">Еталонний розв’язок</p>
            <pre className="overflow-x-auto rounded-lg border border-border bg-surface-2 p-4 font-mono text-[0.8125rem] leading-relaxed">{solution}</pre>
            <div className="space-y-2 text-sm leading-relaxed">
              {exercise.explanation.split(/\n{2,}/).map((p, i) => (
                <p key={i}>
                  <InlineText text={p} />
                </p>
              ))}
            </div>
            {altSolution && (
              <details className="group rounded-lg border border-border">
                <summary className="cursor-pointer px-4 py-2.5 text-sm font-medium text-muted hover:text-fg">Інший розв’язок — та сама відповідь іншим способом</summary>
                <pre className="overflow-x-auto border-t border-border bg-surface-2 p-4 font-mono text-[0.8125rem] leading-relaxed">{altSolution}</pre>
              </details>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

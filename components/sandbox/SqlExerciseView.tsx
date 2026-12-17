"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Play, RotateCcw, CircleCheck, Square } from "lucide-react";
import dictionary from "@/data/seed/dictionary.json";
import { useLessonId } from "@/components/lesson/LessonContext";
import { compareTables } from "@/lib/grading/compare";
import { SqlEngine, getSharedEngine } from "@/lib/sql/engine";
import type { SqlExerciseData } from "@/lib/exercises/types";
import { useProgress } from "@/lib/progress/store";
import { CodeEditor } from "./CodeEditor";
import { ExerciseShell, type Verdict } from "./ExerciseShell";
import { SqlOutput } from "./SqlOutput";
import { useSqlRunner } from "./useSqlRunner";

const SCHEMA: Record<string, string[]> = Object.fromEntries(
  (dictionary as { table: string; columns: { name: string }[] }[]).map((t) => [t.table, t.columns.map((c) => c.name)]),
);
const GRADING_ROWS = 20_000;

/** Завдання з SQL з автоперевіркою: результат запиту порівнюється з результатом еталонного розв’язку. */
export default function SqlExerciseView({ exercise, modeSwitcher }: { exercise: SqlExerciseData; modeSwitcher?: ReactNode }) {
  const lessonId = useLessonId();
  const recordExercise = useProgress((s) => s.recordExercise);
  const isolated = Boolean(exercise.writable) || exercise.dataset === "empty";
  // Звичайне завдання йде на спільній базі лише для читання; завдання на зміни — на власній копії.
  const engine = useMemo(() => (isolated ? new SqlEngine(exercise.dataset, false) : getSharedEngine(exercise.dataset as "shopflow" | "toy")), [isolated, exercise.dataset]);
  useEffect(() => (isolated ? () => engine.dispose() : undefined), [isolated, engine]);
  const { state, run, cancel, reset } = useSqlRunner(engine);
  const [sql, setSql] = useState(exercise.starter);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [checking, setChecking] = useState(false);
  const expected = useRef<Awaited<ReturnType<typeof engine.run>> | null>(null);
  const lastWithRows = <T extends { columns: string[] }>(sets: T[]) => [...sets].reverse().find((r) => r.columns.length > 0);
  const running = state.status === "running";

  useEffect(() => {
    expected.current = null;
  }, [exercise.id]);

  const execute = () => {
    if (!running && !checking && sql.trim()) {
      setVerdict(null);
      void run(sql);
    }
  };

  const check = async () => {
    if (running || checking || !sql.trim()) return;
    setChecking(true);
    setVerdict(null);
    try {
      // Для завдань на зміну даних перевіряємо весь скрипт на свіжій копії бази.
      if (isolated) engine.cancel();
      const mine = await run(sql, GRADING_ROWS);
      setAttempts((n) => n + 1);
      if (!mine.ok) {
        if (mine.error) {
          recordExercise(exercise.id, lessonId, exercise.level, false);
          setVerdict({ ok: false, message: "Запит завершився помилкою, розберіть її вище й спробуйте знову." });
        }
        return;
      }
      if (!expected.current) {
        const reference = isolated ? new SqlEngine(exercise.dataset, false) : engine;
        try {
          expected.current = await reference.run(exercise.solution, { maxRows: GRADING_ROWS });
        } finally {
          if (isolated) reference.dispose();
        }
      }
      const mineLast = lastWithRows(mine.results);
      const refLast = lastWithRows(expected.current.results)!;
      if (!mineLast) {
        recordExercise(exercise.id, lessonId, exercise.level, false);
        setVerdict({ ok: false, message: isolated ? "Скрипт нічого не повернув. Завершіть його оператором SELECT (або використайте RETURNING), який показує результат." : "Запит нічого не повернув. Потрібен SELECT, який виводить таблицю." });
        return;
      }
      const res = compareTables(
        { columns: mineLast.columns, rows: mineLast.rows },
        { columns: refLast.columns, rows: refLast.rows },
        {
          ordered: exercise.ordered,
          checkColumnNames: exercise.checkColumnNames,
          gotTotalRows: mineLast.totalRows,
          expectedTotalRows: refLast.totalRows,
        },
      );
      recordExercise(exercise.id, lessonId, exercise.level, res.ok);
      setVerdict(
        res.ok
          ? { ok: true, message: "Результат збігся з еталоном. Загляньте в «Показати розв’язок»: можливо, є коротший шлях." }
          : { ok: false, message: res.reason ?? "Результат не збігся з еталоном." },
      );
    } finally {
      setChecking(false);
    }
  };


  return (
    <ExerciseShell
      exercise={exercise}
      sessionAttempts={attempts}
      verdict={verdict}
      solution={exercise.solution}
      altSolution={exercise.altSolution}
      modeSwitcher={modeSwitcher}
    >
      <div>
        <CodeEditor value={sql} onChange={setSql} language="sql" onRun={execute} ariaLabel={`Редактор розв’язку: ${exercise.title}`} schema={SCHEMA} minLines={6} />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {running ? (
            <button type="button" onClick={cancel} className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700">
              <Square className="size-4" aria-hidden="true" />
              Зупинити
            </button>
          ) : (
            <>
              <button type="button" onClick={execute} disabled={checking || !sql.trim()} className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-semibold hover:bg-surface-2 disabled:opacity-40">
                <Play className="size-4" aria-hidden="true" />
                Запустити
              </button>
              <button type="button" onClick={() => void check()} disabled={checking || !sql.trim()} className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-bg hover:opacity-90 disabled:opacity-40">
                <CircleCheck className="size-4" aria-hidden="true" />
                Перевірити
              </button>
            </>
          )}
          {(isolated || sql !== exercise.starter) && (
            <button
              type="button"
              onClick={() => {
                if (isolated) engine.cancel();
                setSql(exercise.starter);
                setVerdict(null);
                reset();
              }}
              className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted hover:bg-surface-2 hover:text-fg"
            >
              <RotateCcw className="size-4" aria-hidden="true" />
              {isolated ? "Скинути базу і код" : "Скинути"}
            </button>
          )}
        </div>
        <div className="mt-3" aria-live="polite">
          <SqlOutput state={state} />
        </div>
        {exercise.dataset !== "empty" && (
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer text-xs text-muted hover:text-fg">Таблиці та стовпці</summary>
            <dl className="mt-2 grid gap-x-6 gap-y-2 sm:grid-cols-2">
              {Object.entries(SCHEMA).map(([table, columns]) => (
                <div key={table}>
                  <dt className="font-mono text-xs font-semibold">{table}</dt>
                  <dd className="font-mono text-xs text-muted">{columns.join(", ")}</dd>
                </div>
              ))}
            </dl>
          </details>
        )}
      </div>
    </ExerciseShell>
  );
}

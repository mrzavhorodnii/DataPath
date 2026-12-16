"use client";

import { useEffect, useMemo, useState } from "react";
import { RotateCcw, CircleCheck } from "lucide-react";
import { useLessonId } from "@/components/lesson/LessonContext";
import { Sheet, a1, expandRange, type CellValue } from "@/lib/excel/engine";
import type { ExcelExerciseData } from "@/lib/exercises/types";
import { useProgress } from "@/lib/progress/store";
import { ExcelGrid } from "./ExcelGrid";
import { ExerciseShell, type Verdict } from "./ExerciseShell";

function sameValue(a: CellValue, b: CellValue): boolean {
  if (typeof a === "number" && typeof b === "number") return Math.abs(a - b) <= Math.max(1e-9, 1e-9 * Math.max(Math.abs(a), Math.abs(b)));
  if (typeof a === "object" || typeof b === "object") return false; // помилка ніколи не буває правильною відповіддю
  return a === b;
}

/** Завдання на формули: значення в клітинках відповіді порівнюються з результатом еталонних формул. */
export default function ExcelExerciseView({ exercise }: { exercise: ExcelExerciseData }) {
  const lessonId = useLessonId();
  const recordExercise = useProgress((s) => s.recordExercise);
  const [version, setVersion] = useState(0);
  const [generation, setGeneration] = useState(0);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [attempts, setAttempts] = useState(0);

  const answer = useMemo(() => expandRange(exercise.answerRange), [exercise.answerRange]);
  const answerSet = useMemo(() => new Set(answer.map((c) => `${c.col},${c.row}`)), [answer]);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const dataKey = JSON.stringify(exercise.data);
  const gridSize = useMemo(() => {
    const refs = [...answer, ...Object.keys(exercise.expected ?? {}).flatMap((c) => expandRange(c))];
    const rows = Math.max(exercise.data.length, ...refs.map((c) => c.row + 1));
    const cols = Math.max(exercise.data.reduce((m, r) => Math.max(m, r.length), 0), ...refs.map((c) => c.col + 1));
    return { rows, cols };
  }, [answer, exercise.data, exercise.expected]);
  useEffect(() => {
    const created = new Sheet(JSON.parse(dataKey), gridSize);
    setSheet(created);
    return () => created.destroy();
  }, [dataKey, generation, gridSize]);

  const check = () => {
    if (!sheet) return;
    setAttempts((n) => n + 1);
    const reference = new Sheet(exercise.data);
    try {
      for (const [cell, formula] of Object.entries(exercise.solution)) {
        const [ref] = expandRange(cell);
        reference.set(ref, formula);
      }
      const requireFormula = exercise.requireFormula ?? true;
      for (const ref of answer) {
        const name = a1(ref);
        if (sheet.raw(ref) === "") {
          return fail(`Клітинка ${name} порожня. Заповніть усі клітинки діапазону ${exercise.answerRange}.`);
        }
        if (requireFormula && !sheet.isFormula(ref)) {
          return fail(`У клітинці ${name} потрібна формула, а не готове число: після зміни даних відповідь має перераховуватися.`);
        }
        const mine = sheet.value(ref);
        if (typeof mine === "object" && mine !== null) {
          return fail(`У клітинці ${name} помилка ${mine.error}. Перевірте посилання і назви функцій.`);
        }
        if (!sameValue(mine, reference.value(ref))) {
          return fail(`Значення в клітинці ${name} не збігається з очікуваним. Перевірте посилання на клітинки, абсолютні адреси ($) і порядок аргументів.`);
        }
      }
      // Клітинки «переливу»: формула одна, а результат займає сусідні клітинки — звіряємо і їх.
      for (const cell of Object.keys(exercise.expected ?? {})) {
        const [ref] = expandRange(cell);
        if (answerSet.has(`${ref.col},${ref.row}`)) continue;
        if (!sameValue(sheet.value(ref), reference.value(ref))) {
          return fail(`Результат формули не збігся з очікуваним у клітинці ${a1(ref)}. Перевірте аргументи та діапазони.`);
        }
      }
      recordExercise(exercise.id, lessonId, exercise.level, true);
      setVerdict({ ok: true, message: "Усі клітинки відповіді рахуються правильно. Змініть вихідні дані й переконайтеся, що формули перераховуються." });
    } finally {
      reference.destroy();
    }
  };

  function fail(message: string) {
    recordExercise(exercise.id, lessonId, exercise.level, false);
    setVerdict({ ok: false, message });
  }

  const solutionText = Object.entries(exercise.solution)
    .map(([cell, f]) => `${cell}: ${f}`)
    .join("\n");

  return (
    <ExerciseShell
      exercise={exercise}
      sessionAttempts={attempts}
      verdict={verdict}
      solution={solutionText}
    >
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted">
            Введіть формули у підсвічені клітинки <span className="font-mono">{exercise.answerRange}</span>.
          </p>
        </div>
        {!sheet ? (
          <div className="h-64 animate-pulse rounded-xl border border-border bg-surface" aria-busy="true" />
        ) : (
        <ExcelGrid
          sheet={sheet}
          version={version}
          showLinks={false}
          formats={exercise.formats}
          answerCells={answerSet}
          isEditable={(ref) => answerSet.has(`${ref.col},${ref.row}`)}
          onChange={() => {
            setVerdict(null);
            setVersion((v) => v + 1);
          }}
          ariaLabel={`Таблиця до завдання: ${exercise.title}`}
        />
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={check} className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-bg hover:opacity-90">
            <CircleCheck className="size-4" aria-hidden="true" />
            Перевірити
          </button>
          <button
            type="button"
            onClick={() => {
              setGeneration((g) => g + 1);
              setVersion((v) => v + 1);
              setVerdict(null);
            }}
            className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted hover:bg-surface-2 hover:text-fg"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            Скинути
          </button>
        </div>
      </div>
    </ExerciseShell>
  );
}

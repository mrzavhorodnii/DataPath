"use client";

import { useRef, useState, type ReactNode } from "react";
import { Play, RotateCcw, CircleCheck, Square } from "lucide-react";
import { useLessonId } from "@/components/lesson/LessonContext";
import { compareTables, compareValues, type Table } from "@/lib/grading/compare";
import type { PythonExerciseData } from "@/lib/exercises/types";
import type { PyValue } from "@/lib/python/client";
import { getPythonEngine } from "@/lib/python/client";
import { useProgress } from "@/lib/progress/store";
import { CodeEditor } from "./CodeEditor";
import { ExerciseShell, type Verdict } from "./ExerciseShell";
import { PythonOutput } from "./PythonOutput";
import { usePythonRunner } from "./usePythonRunner";

function toTable(v: PyValue | null): { table: Table; total: number } | null {
  if (!v) return null;
  if (v.kind === "table") return { table: { columns: v.columns, rows: v.rows }, total: v.totalRows };
  if (v.kind === "scalar") return { table: { columns: ["value"], rows: [[v.value]] }, total: 1 };
  return null;
}

/** Завдання з Python/Pandas: код користувача кладе відповідь у змінну `result`, яка порівнюється з еталоном. */
export default function PandasExerciseView({ exercise, modeSwitcher }: { exercise: PythonExerciseData; modeSwitcher?: ReactNode }) {
  const lessonId = useLessonId();
  const recordExercise = useProgress((s) => s.recordExercise);
  const sandboxId = `exercise-${exercise.id}`;
  const { state, run, cancel, resetNamespace } = usePythonRunner(sandboxId);
  const [code, setCode] = useState(exercise.starter);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [checking, setChecking] = useState(false);
  const expected = useRef<PyValue | null>(null);
  const running = state.status === "running";

  const options = { datasets: exercise.datasets };

  const execute = () => {
    if (!running && !checking && code.trim()) {
      setVerdict(null);
      void run(code, options);
    }
  };

  const check = async () => {
    if (running || checking || !code.trim()) return;
    setChecking(true);
    setVerdict(null);
    try {
      const mine = await run(code, { ...options, capture: "result" });
      setAttempts((n) => n + 1);
      if (!mine.ok) return;
      const { error, captured } = mine.result;
      if (error?.missingResult) {
        recordExercise(exercise.id, lessonId, exercise.level, false);
        setVerdict({ ok: false, message: "Відповідь потрібно зберегти у змінну result, наприклад: result = df.groupby(...).sum()." });
        return;
      }
      if (error) {
        recordExercise(exercise.id, lessonId, exercise.level, false);
        setVerdict({ ok: false, message: "Код завершився помилкою, розберіть її вище й спробуйте знову." });
        return;
      }
      if (!expected.current) {
        const ref = await getPythonEngine().run(`${sandboxId}:solution`, exercise.solution, { ...options, capture: "result" });
        if (ref.error) throw new Error(`Еталонний розв’язок завдання «${exercise.id}» завершився помилкою: ${ref.error.message}`);
        expected.current = ref.captured;
      }
      const gotRepr = captured?.kind === "repr" ? captured : null;
      const wantRepr = expected.current?.kind === "repr" ? expected.current : null;
      if (gotRepr || wantRepr) {
        // Списки, словники, множини й масиви порівнюються за JSON-представленням.
        const asJson = (v: PyValue | null) => (v?.kind === "repr" ? v.json : v?.kind === "scalar" ? v.value : undefined);
        const g = asJson(captured);
        const w = asJson(expected.current);
        if (g === undefined || w === undefined) {
          recordExercise(exercise.id, lessonId, exercise.level, false);
          setVerdict({ ok: false, message: "Змінна result має бути числом, рядком, списком, словником або таблицею." });
          return;
        }
        const cmp = compareValues(g, w);
        recordExercise(exercise.id, lessonId, exercise.level, cmp.ok);
        setVerdict(cmp.ok ? { ok: true, message: "Результат збігся з еталоном. Погляньте на розбір: можливо, є лаконічніший спосіб." } : { ok: false, message: cmp.reason ?? "Результат не збігся з еталоном." });
        return;
      }
      const got = toTable(captured);
      const want = toTable(expected.current);
      if (!got || !want) {
        recordExercise(exercise.id, lessonId, exercise.level, false);
        setVerdict({ ok: false, message: "Змінна result має бути таблицею (DataFrame), стовпцем (Series) або числом." });
        return;
      }
      const res = compareTables(got.table, want.table, {
        ordered: exercise.ordered,
        checkColumnNames: exercise.checkColumnNames ?? true,
        gotTotalRows: got.total,
        expectedTotalRows: want.total,
      });
      recordExercise(exercise.id, lessonId, exercise.level, res.ok);
      setVerdict(
        res.ok
          ? { ok: true, message: "Результат збігся з еталоном. Погляньте на розбір: можливо, є лаконічніший спосіб." }
          : { ok: false, message: res.reason ?? "Результат не збігся з еталоном." },
      );
    } catch (e) {
      setVerdict({ ok: false, message: e instanceof Error ? e.message : "Не вдалося виконати перевірку." });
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
        <p className="mb-2 text-xs text-muted">
          {exercise.datasets.length > 0 && (
            <>
              Таблиці: <span className="font-mono">{exercise.datasets.join(", ")}</span>.{" "}
            </>
          )}
          Збережіть відповідь у змінну <span className="font-mono">result</span>.
        </p>
        <CodeEditor value={code} onChange={setCode} language="python" onRun={execute} ariaLabel={`Редактор розв’язку: ${exercise.title}`} minLines={6} />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {running ? (
            <button type="button" onClick={cancel} className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700">
              <Square className="size-4" aria-hidden="true" />
              Зупинити
            </button>
          ) : (
            <>
              <button type="button" onClick={execute} disabled={checking || !code.trim()} className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-semibold hover:bg-surface-2 disabled:opacity-40">
                <Play className="size-4" aria-hidden="true" />
                Запустити
              </button>
              <button type="button" onClick={() => void check()} disabled={checking || !code.trim()} className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-bg hover:opacity-90 disabled:opacity-40">
                <CircleCheck className="size-4" aria-hidden="true" />
                Перевірити
              </button>
            </>
          )}
          {code !== exercise.starter && (
            <button
              type="button"
              onClick={() => {
                setCode(exercise.starter);
                setVerdict(null);
                void resetNamespace();
              }}
              className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted hover:bg-surface-2 hover:text-fg"
            >
              <RotateCcw className="size-4" aria-hidden="true" />
              Скинути
            </button>
          )}
        </div>
        <div className="mt-3" aria-live="polite">
          <PythonOutput state={state} />
        </div>
      </div>
    </ExerciseShell>
  );
}

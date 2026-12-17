"use client";

import { useEffect, useMemo, useState } from "react";
import { Database, Terminal } from "lucide-react";
import { useToolPreference, type ToolChoice } from "@/components/lesson/ToolContext";
import { toPythonExercise, toSqlExercise, type DualExerciseData } from "@/lib/exercises/types";
import { cn } from "@/lib/utils";
import { useExamMode } from "./ExamContext";
import PandasExerciseView from "./PandasExerciseView";
import SqlExerciseView from "./SqlExerciseView";

/**
 * Завдання з вибором інструменту: учень може розв’язати його на Python (Pandas) або на SQL (PostgreSQL).
 * Прогрес зараховується за спільним id завдання незалежно від обраної мови; чернетки в обох вкладках зберігаються.
 */
export default function DualExerciseView({ exercise }: { exercise: DualExerciseData }) {
  const exam = useExamMode();
  const examActive = Boolean(exam?.active);
  const pref = useToolPreference();

  const defaultMode: ToolChoice = exercise.type === "sql" ? "sql" : "python";
  const [mode, setMode] = useState<ToolChoice>(() => (!examActive && pref?.tool ? pref.tool : defaultMode));
  const [visited, setVisited] = useState<{ python: boolean; sql: boolean }>(() => ({
    python: mode === "python",
    sql: mode === "sql",
  }));

  // Синхронізація із загальним перемикачем уроку (тільки поза іспитом).
  useEffect(() => {
    if (examActive || !pref?.tool) return;
    setMode(pref.tool);
    setVisited((v) => (v[pref.tool!] ? v : { ...v, [pref.tool!]: true }));
  }, [examActive, pref?.tool, pref?.version]);

  const activeMode: ToolChoice = examActive ? defaultMode : mode;

  const selectMode = (next: ToolChoice) => {
    setMode(next);
    setVisited((v) => (v[next] ? v : { ...v, [next]: true }));
  };

  const pyExercise = useMemo(() => toPythonExercise(exercise), [exercise]);
  const sqlExercise = useMemo(() => toSqlExercise(exercise), [exercise]);

  const switcher = examActive ? undefined : (
    <div
      className="inline-flex rounded-lg border border-border bg-bg p-0.5"
      role="tablist"
      aria-label="Мова розв’язку"
    >
      {(
        [
          ["python", "Python (Pandas)", Terminal],
          ["sql", "SQL (PostgreSQL)", Database],
        ] as const
      ).map(([id, label, Icon]) => {
        const active = activeMode === id;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => selectMode(id)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
              active ? "bg-accent text-bg font-semibold" : "text-muted hover:text-fg",
            )}
          >
            <Icon className="size-3.5" aria-hidden="true" />
            {label}
          </button>
        );
      })}
    </div>
  );

  return (
    <div>
      {(visited.python || activeMode === "python") && (
        <div hidden={activeMode !== "python"}>
          <PandasExerciseView exercise={pyExercise} modeSwitcher={switcher} />
        </div>
      )}
      {(visited.sql || activeMode === "sql") && (
        <div hidden={activeMode !== "sql"}>
          <SqlExerciseView exercise={sqlExercise} modeSwitcher={switcher} />
        </div>
      )}
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import { Database, Play, RotateCcw, Square } from "lucide-react";
import dictionary from "@/data/seed/dictionary.json";
import { SqlEngine, getSharedEngine, type DatasetName } from "@/lib/sql/engine";
import { CodeEditor } from "./CodeEditor";
import { SqlOutput } from "./SqlOutput";
import { useSqlRunner } from "./useSqlRunner";

export interface SqlSandboxProps {
  /** Початковий текст запиту. */
  code?: string;
  /** shopflow — повний датасет, toy — іграшкова, empty — порожня база. */
  dataset?: DatasetName;
  /**
   * Режим змін: у пісочниці своя ізольована база, в ній працюють INSERT, UPDATE, DELETE і CREATE.
   * Кнопка «Скинути базу» повертає початковий стан. Без цього прапора база спільна й лише для читання.
   */
  writable?: boolean;
  title?: string;
  minLines?: number;
  /** Приклад навмисно завершується помилкою (для перевірки уроків); на поведінку не впливає. */
  expectError?: boolean;
}

const SCHEMA: Record<string, string[]> = Object.fromEntries(
  (dictionary as { table: string; columns: { name: string }[] }[]).map((t) => [t.table, t.columns.map((c) => c.name)]),
);

const DATASET_LABEL: Record<DatasetName, string> = {
  shopflow: "ShopFlow, повний датасет",
  toy: "ShopFlow, toy-база",
  empty: "порожня база",
};

export default function SqlSandbox({ code = "SELECT 1;", dataset = "shopflow", writable = false, title, minLines = 5 }: SqlSandboxProps) {
  const engine = useMemo(() => (writable || dataset === "empty" ? new SqlEngine(dataset, false) : getSharedEngine(dataset)), [dataset, writable]);
  const { state, run, cancel, reset } = useSqlRunner(engine);
  const [sql, setSql] = useState(code);
  const running = state.status === "running";
  const schema = dataset === "empty" ? undefined : SCHEMA;

  // Приватні рушії живуть разом із компонентом.
  useEffect(() => (writable || dataset === "empty" ? () => engine.dispose() : undefined), [engine, writable, dataset]);

  const execute = () => {
    if (!running && sql.trim()) void run(sql);
  };

  const resetDatabase = () => {
    engine.cancel();
    setSql(code);
    reset();
  };

  return (
    <div className="not-prose my-6" role="group" aria-label={title ?? "SQL-пісочниця"}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <Database className="size-3.5" aria-hidden="true" />
          {title ?? "SQL"} · {DATASET_LABEL[dataset]}
          {!writable && dataset !== "empty" && " · лише читання"}
        </span>
        <span className="hidden sm:inline">Ctrl/⌘ + Enter — запустити</span>
      </div>

      <CodeEditor value={sql} onChange={setSql} language="sql" onRun={execute} ariaLabel="Редактор SQL-запиту" schema={schema} minLines={minLines} />

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {running ? (
          <button type="button" onClick={cancel} className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700">
            <Square className="size-4" aria-hidden="true" />
            Зупинити
          </button>
        ) : (
          <button type="button" onClick={execute} disabled={!sql.trim()} className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-bg hover:opacity-90 disabled:opacity-40">
            <Play className="size-4" aria-hidden="true" />
            Запустити
          </button>
        )}
        {(writable || sql !== code) && (
          <button type="button" onClick={resetDatabase} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-surface-2">
            <RotateCcw className="size-4" aria-hidden="true" />
            {writable ? "Скинути базу" : "Початковий запит"}
          </button>
        )}
      </div>

      <div className="mt-3" aria-live="polite">
        <SqlOutput state={state} />
      </div>

      {dataset !== "empty" && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-muted hover:text-fg">Таблиці та стовпці</summary>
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
  );
}

"use client";

import { useId, useState } from "react";
import { Play, RotateCcw, Square, Terminal } from "lucide-react";
import { CodeEditor } from "./CodeEditor";
import { PythonOutput } from "./PythonOutput";
import { usePythonRunner } from "./usePythonRunner";

export interface PythonSandboxProps {
  code?: string;
  /** Таблиці ShopFlow, які будуть доступні як DataFrame: `["users", "orders"]`. */
  datasets?: string[];
  title?: string;
  minLines?: number;
  /** Приклад навмисно завершується помилкою (урок показує, як вона виглядає): перевірка контенту це враховує. */
  expectError?: boolean;
}

export default function PythonSandbox({ code = "print('Привіт, аналітику!')", datasets = [], title, minLines = 5 }: PythonSandboxProps) {
  const sandboxId = `sandbox-${useId()}`;
  const { state, run, cancel, resetNamespace } = usePythonRunner(sandboxId);
  const [source, setSource] = useState(code);
  const running = state.status === "running";

  const execute = () => {
    if (!running && source.trim()) void run(source, { datasets });
  };

  return (
    <div className="not-prose my-6" role="group" aria-label={title ?? "Python-пісочниця"}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <Terminal className="size-3.5" aria-hidden="true" />
          {title ?? "Python"}
          {datasets.length > 0 && ` · таблиці: ${datasets.join(", ")}`}
        </span>
        <span className="hidden sm:inline">Ctrl/⌘ + Enter — запустити</span>
      </div>

      <CodeEditor value={source} onChange={setSource} language="python" onRun={execute} ariaLabel="Редактор Python-коду" minLines={minLines} />

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {running ? (
          <button type="button" onClick={cancel} className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700">
            <Square className="size-4" aria-hidden="true" />
            Зупинити
          </button>
        ) : (
          <button type="button" onClick={execute} disabled={!source.trim()} className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-bg hover:opacity-90 disabled:opacity-40">
            <Play className="size-4" aria-hidden="true" />
            Запустити
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            setSource(code);
            void resetNamespace();
          }}
          className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-surface-2"
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          Скинути
        </button>
      </div>

      <div className="mt-3" aria-live="polite">
        <PythonOutput state={state} />
      </div>
    </div>
  );
}

"use client";

import { AlertCircle, Loader2, OctagonX } from "lucide-react";
import { explainPythonError } from "@/lib/python/errors";
import type { PyValue } from "@/lib/python/client";
import type { Cell } from "@/lib/sql/engine";
import { ResultTable } from "./ResultTable";
import type { PyState } from "./usePythonRunner";

function formatMs(ms: number) {
  return ms < 1000 ? `${Math.max(1, Math.round(ms))} мс` : `${(ms / 1000).toFixed(1)} с`;
}

function Value({ value }: { value: PyValue }) {
  if (value.kind === "table") {
    return (
      <div>
        <ResultTable columns={value.columns} rows={value.rows as Cell[][]} totalRows={value.totalRows} caption="Результат виразу" />
        <p className="mt-1 text-xs text-muted">
          {value.shape[0].toLocaleString("uk-UA")} × {value.shape[1]} (рядків × стовпців)
        </p>
      </div>
    );
  }
  return <pre className="overflow-x-auto rounded-lg border border-border bg-surface-2 p-3 font-mono text-[0.8125rem] leading-relaxed">{value.text}</pre>;
}

export function PythonOutput({ state }: { state: PyState }) {
  if (state.status === "idle") {
    return <p className="text-sm text-muted">Натисніть «Запустити» або Ctrl/⌘ + Enter. Результат останнього виразу виводиться автоматично, як у Jupyter.</p>;
  }
  if (state.status === "running") {
    const p = state.progress;
    const pct = p && p.total ? Math.min(99, Math.round((p.loaded / p.total) * 100)) : null;
    return (
      <div className="flex items-center gap-3 text-sm text-muted" role="status" aria-live="polite">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        <span>
          {p?.label ?? "Запускаю Python…"}
          {pct !== null && ` ${pct}%`}
        </span>
      </div>
    );
  }
  if (state.status === "cancelled") {
    return (
      <p className="flex items-center gap-2 text-sm text-muted" role="status">
        <OctagonX className="size-4" aria-hidden="true" />
        Виконання зупинено. Python перезапущено: змінні скинуто.
      </p>
    );
  }
  if (state.status === "failed") {
    return (
      <div role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-4 text-sm">
        <p className="font-semibold">Не вдалося запустити Python</p>
        <p className="mt-1">{state.message}</p>
        <p className="mt-1 text-muted">Python завантажується з інтернету (jsDelivr). Перевірте з’єднання і спробуйте знову.</p>
      </div>
    );
  }

  const { result } = state;
  const err = result.error && !result.error.missingResult ? result.error : null;
  const explained = err ? explainPythonError(err.type, err.message) : null;

  return (
    <div className="space-y-3">
      {result.stdout && <pre className="overflow-x-auto whitespace-pre-wrap rounded-lg border border-border bg-surface-2 p-3 font-mono text-[0.8125rem] leading-relaxed">{result.stdout}</pre>}
      {result.value && <Value value={result.value} />}
      {result.figures.map((src, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={i} src={src} data-plot alt={`Графік ${i + 1}, побудований вашим кодом`} className="max-w-full rounded-lg border border-border bg-white" />
      ))}
      {err && explained && (
        <div role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-4 text-sm leading-relaxed">
          <p className="flex items-center gap-2 font-semibold text-red-800 dark:text-red-300">
            <AlertCircle className="size-4" aria-hidden="true" />
            {explained.title}
            {err.line && <span className="font-normal text-muted">· рядок {err.line}</span>}
          </p>
          <p className="mt-1.5">{explained.hint}</p>
          <pre className="mt-2 overflow-x-auto whitespace-pre-wrap rounded-md bg-surface/60 p-2.5 font-mono text-xs">{err.traceback}</pre>
        </div>
      )}
      {!result.stdout && !result.value && !result.figures.length && !err && (
        <p className="text-sm text-muted">Код виконано без виводу. Щоб побачити значення, поставте його останнім рядком або викличте print().</p>
      )}
      <p className="text-xs text-muted">{formatMs(result.elapsedMs)}</p>
    </div>
  );
}

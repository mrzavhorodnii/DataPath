"use client";

import { useState } from "react";
import { AlertCircle, Loader2, OctagonX } from "lucide-react";
import { ResultTable } from "./ResultTable";
import type { RunState } from "./useSqlRunner";

function formatMs(ms: number) {
  return ms < 1000 ? `${Math.max(1, Math.round(ms))} мс` : `${(ms / 1000).toFixed(1)} с`;
}

/** Показує прогрес, помилку українською або таблиці результатів (по вкладці на кожен оператор). */
export function SqlOutput({ state }: { state: RunState }) {
  // За замовчуванням показуємо результат останнього оператора; вибір користувача запам’ятовуємо для конкретного запуску.
  const [picked, setPicked] = useState<{ run: unknown; index: number } | null>(null);

  if (state.status === "idle") {
    return <p className="text-sm text-muted">Натисніть «Запустити» або Ctrl/⌘ + Enter. Перший запуск завантажує дані.</p>;
  }

  if (state.status === "running") {
    const p = state.progress;
    const pct = p && p.total ? Math.min(99, Math.round((p.loaded / p.total) * 100)) : null;
    return (
      <div className="flex items-center gap-3 text-sm text-muted" role="status" aria-live="polite">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        <span>
          {p?.label ?? "Виконую…"}
          {pct !== null && ` ${pct}%`}
        </span>
      </div>
    );
  }

  if (state.status === "cancelled") {
    return (
      <p className="flex items-center gap-2 text-sm text-muted" role="status">
        <OctagonX className="size-4" aria-hidden="true" />
        Виконання зупинено. Під час наступного запуску рушій завантажиться заново.
      </p>
    );
  }

  if (state.status === "error") {
    const { error } = state;
    return (
      <div role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-4 text-sm leading-relaxed">
        <p className="flex items-center gap-2 font-semibold text-red-800 dark:text-red-300">
          <AlertCircle className="size-4" aria-hidden="true" />
          {error.title}
          {error.location && <span className="font-normal text-muted">· рядок {error.location.line}, стовпець {error.location.column}</span>}
        </p>
        <p className="mt-1.5">{error.message}</p>
        <details className="mt-2 text-xs text-muted">
          <summary className="cursor-pointer">Оригінальне повідомлення PostgreSQL</summary>
          <pre className="mt-1.5 whitespace-pre-wrap font-mono">{error.original}</pre>
        </details>
      </div>
    );
  }

  const { results, elapsedMs } = state;
  const index = picked && picked.run === results ? Math.min(picked.index, results.length - 1) : results.length - 1;
  const current = results[index];
  const hasRows = current.columns.length > 0;

  return (
    <div className="space-y-2">
      {results.length > 1 && (
        <div role="tablist" aria-label="Результати операторів" className="flex flex-wrap gap-1">
          {results.map((r, i) => (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={i === index}
              onClick={() => setPicked({ run: results, index: i })}
              className={
                i === index
                  ? "rounded-md bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent"
                  : "rounded-md px-2.5 py-1 text-xs text-muted hover:bg-surface-2"
              }
            >
              Оператор {i + 1}
              {r.columns.length > 0 && ` · ${r.totalRows} рядк.`}
            </button>
          ))}
        </div>
      )}
      {hasRows ? (
        <ResultTable columns={current.columns} rows={current.rows} totalRows={current.totalRows} caption="Результат запиту" />
      ) : (
        <p className="rounded-lg border border-border bg-surface-2 px-4 py-3 text-sm" role="status">
          Команду виконано{current.affectedRows ? `. Змінено рядків: ${current.affectedRows}` : ""}.
        </p>
      )}
      <p className="text-xs text-muted" aria-live="polite">
        {hasRows ? `${current.totalRows.toLocaleString("uk-UA")} рядк. · ` : ""}
        {formatMs(elapsedMs)}
      </p>
    </div>
  );
}

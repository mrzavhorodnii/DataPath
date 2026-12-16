"use client";

import { useState } from "react";
import { ExcelSimulator, PythonSandbox, SqlSandbox } from "@/components/mdx/lazy";
import { cn } from "@/lib/utils";
import { SHEETS_EXAMPLES, PY_EXAMPLES, SQL_EXAMPLES } from "@/lib/sandbox/examples";

function ExampleList<T extends { title: string }>({ examples, active, onPick }: { examples: T[]; active: number; onPick: (i: number) => void }) {
  return (
    <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Приклади">
      {examples.map((e, i) => (
        <button
          key={e.title}
          type="button"
          aria-pressed={i === active}
          onClick={() => onPick(i)}
          className={cn(
            "rounded-lg border px-3 py-1.5 text-sm font-medium",
            i === active ? "border-accent-border bg-accent-soft text-accent" : "border-border text-muted hover:bg-surface-2 hover:text-fg",
          )}
        >
          {e.title}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------ SQL ------------------------------ */

export function SqlPlayground() {
  const [i, setI] = useState(0);
  const ex = SQL_EXAMPLES[i];
  return (
    <div>
      <ExampleList examples={SQL_EXAMPLES} active={i} onPick={setI} />
      <SqlSandbox key={i} code={ex.code} dataset={ex.dataset} writable={ex.writable} minLines={8} title="Вільний запит" />
    </div>
  );
}

/* ----------------------------- Python ----------------------------- */

export function PythonPlayground() {
  const [i, setI] = useState(0);
  const ex = PY_EXAMPLES[i];
  return (
    <div>
      <ExampleList examples={PY_EXAMPLES} active={i} onPick={setI} />
      <PythonSandbox key={i} code={ex.code} datasets={ex.datasets} minLines={8} title="Вільний код" />
    </div>
  );
}

/* ----------------------------- Таблиці ----------------------------- */

export function SheetsPlayground() {
  const [i, setI] = useState(0);
  const ex = SHEETS_EXAMPLES[i];
  return (
    <div>
      <ExampleList examples={SHEETS_EXAMPLES} active={i} onPick={setI} />
      <ExcelSimulator key={i} data={ex.data} rows={ex.rows} cols={ex.cols} formats={ex.formats} readOnly={ex.readOnly} title="Пісочниця формул" />
    </div>
  );
}

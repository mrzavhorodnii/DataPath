"use client";

import { useEffect, useMemo, useState } from "react";
import { Link2, RotateCcw, Table2 } from "lucide-react";
import { Sheet, expandRange, parseA1 } from "@/lib/excel/engine";
import { ExcelGrid, type CellFormat } from "./ExcelGrid";
import { cn } from "@/lib/utils";

export interface ExcelSimulatorProps {
  /** Вихідні дані: формули пишуться англійською і починаються з «=». */
  data: (string | number | null)[][];
  rows?: number;
  cols?: number;
  /** Діапазони лише для читання, наприклад `["A1:D1"]`. */
  readOnly?: string[];
  formats?: Record<string, CellFormat>;
  title?: string;
}

/** Міні-таблиця на HyperFormula: формули рахуються, як у Excel, видно, від чого залежить клітинка. */
export default function ExcelSimulator({ data, rows = 8, cols = 6, readOnly = [], formats, title }: ExcelSimulatorProps) {
  const [showLinks, setShowLinks] = useState(true);
  const [version, setVersion] = useState(0);
  const [generation, setGeneration] = useState(0);

  // Таблиця створюється в ефекті: так її знищення під час демонтажу (і подвійний запуск ефектів у StrictMode) безпечне.
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const dataKey = JSON.stringify(data);
  useEffect(() => {
    const created = new Sheet(JSON.parse(dataKey), { rows, cols });
    setSheet(created);
    return () => created.destroy();
  }, [dataKey, rows, cols, generation]);

  const locked = useMemo(() => {
    const set = new Set<string>();
    for (const range of readOnly) for (const c of expandRange(range)) set.add(`${c.col},${c.row}`);
    return set;
  }, [readOnly]);

  const toggle = "rounded-md px-2.5 py-1 text-xs font-medium";
  return (
    <section className="not-prose my-6" aria-label={title ?? "Симулятор Excel"}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
          <Table2 className="size-3.5" aria-hidden="true" />
          {title ?? "Excel"}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" aria-pressed={showLinks} onClick={() => setShowLinks((v) => !v)} className={cn("inline-flex items-center gap-1.5 rounded-lg border border-border", toggle, showLinks ? "bg-accent-soft text-accent" : "text-muted hover:text-fg")}>
            <Link2 className="size-3.5" aria-hidden="true" />
            Зв’язки
          </button>
          <button
            type="button"
            onClick={() => {
              setGeneration((g) => g + 1);
              setVersion((v) => v + 1);
            }}
            className={cn("inline-flex items-center gap-1.5 rounded-lg border border-border text-muted hover:text-fg", toggle)}
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            Скинути
          </button>
        </div>
      </div>
      {!sheet ? (
        <div className="h-64 animate-pulse rounded-xl border border-border bg-surface" aria-busy="true" />
      ) : (
      <ExcelGrid
        sheet={sheet}
        version={version}
        showLinks={showLinks}
        formats={formats}
        isEditable={(ref) => !locked.has(`${ref.col},${ref.row}`)}
        onChange={() => setVersion((v) => v + 1)}
        ariaLabel={title ?? "Таблиця Excel"}
      />
      )}
    </section>
  );
}

export { parseA1 };

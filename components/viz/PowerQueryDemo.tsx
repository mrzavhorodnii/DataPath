"use client";

import { useState } from "react";
import { QUERY_STEPS, RAW, runUntil } from "@/lib/excel/powerquery";
import { cn } from "@/lib/utils";
import { VizFrame, btn } from "./VizFrame";

/** Застосовані кроки Power Query: оберіть крок — праворуч таблиця після нього та рядок мовою M. */
export default function PowerQueryDemo() {
  const [index, setIndex] = useState(0);
  const step = QUERY_STEPS[index];
  const table = runUntil(index, RAW);

  return (
    <VizFrame title="Power Query: кроки очищення" caption="Ліворуч — список «Застосованих кроків», як у редакторі запитів. Натисніть на крок: праворуч таблиця після нього та відповідний рядок коду мовою M.">
      <div className="grid gap-4 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
        <ol className="space-y-1" aria-label="Застосовані кроки">
          {QUERY_STEPS.map((s, i) => (
            <li key={s.name}>
              <button type="button" aria-current={i === index} onClick={() => setIndex(i)} className={cn("w-full rounded-lg border px-3 py-1.5 text-left text-sm", i === index ? "border-accent bg-accent/15 font-semibold" : i < index ? "border-border bg-surface-2" : "border-border opacity-70 hover:opacity-100")}>
                <span className="mr-1.5 text-xs text-muted">{i + 1}.</span>
                {s.name}
              </button>
            </li>
          ))}
        </ol>
        <div className="min-w-0">
          <p className="text-sm">{step.note}</p>
          <pre className="my-2 overflow-x-auto rounded-lg border border-border bg-surface-2 p-3 font-mono text-xs leading-relaxed">{step.m}</pre>
          <div className="max-h-72 overflow-auto rounded-lg border border-border">
            <table className="w-full border-collapse text-sm">
              <thead className="sticky top-0 bg-surface-2">
                <tr>
                  {table.columns.map((c, i) => (
                    <th key={i} className="border-b border-border px-3 py-1.5 text-left font-semibold">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.rows.map((r, ri) => (
                  <tr key={ri} className="border-t border-border">
                    {r.map((v, ci) => (
                      <td key={ci} className={cn("px-3 py-1 tabular-nums", typeof v === "number" && "text-right")}>
                        {v === null ? <span className="text-muted">null</span> : typeof v === "number" ? v.toLocaleString("uk-UA") : <span className="whitespace-pre">{v}</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex gap-2">
            <button type="button" className={btn} disabled={index === 0} onClick={() => setIndex((i) => Math.max(0, i - 1))}>
              Назад
            </button>
            <button type="button" className={btn} disabled={index === QUERY_STEPS.length - 1} onClick={() => setIndex((i) => Math.min(QUERY_STEPS.length - 1, i + 1))}>
              Далі
            </button>
          </div>
        </div>
      </div>
    </VizFrame>
  );
}

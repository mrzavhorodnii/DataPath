"use client";

import { useState } from "react";
import data from "@/data/metrics/cohorts.json";
import { cn } from "@/lib/utils";
import { VizFrame } from "./VizFrame";

type Mode = "day" | "week" | "month";

interface Matrix {
  labels: string[];
  sizes: number[];
  values: (number | null)[][];
  unit: string;
}

const MODES: { id: Mode; title: string; cohort: string; note: string }[] = [
  { id: "month", title: "Місяці", cohort: "місяць першого замовлення", note: "Частка клієнтів когорти, які зробили хоча б одне виконане замовлення в k-му місяці після першого. Усі 24 місяці даних ShopFlow." },
  { id: "week", title: "Тижні", cohort: "тиждень першого замовлення", note: "Ті самі клієнти, але когорти за тижнями першого замовлення (останні 20 тижнів) і стовпці в тижнях." },
  { id: "day", title: "Дні", cohort: "тиждень першої активності", note: "За подіями застосунку (iOS і Android, з липня 2025): частка користувачів когорти, активних рівно на N-й день після першого дня." },
];

const MATRICES = data as unknown as Record<Mode, Matrix>;

/** Теплова карта утримання когорт на даних ShopFlow з перемиканням дні / тижні / місяці. */
export default function CohortRetentionHeatmap({ initial = "month" }: { initial?: Mode }) {
  const [mode, setMode] = useState<Mode>(initial);
  const m = MATRICES[mode];
  const meta = MODES.find((x) => x.id === mode)!;
  const cols = m.values[0].length;
  const startCol = mode === "day" ? 1 : 0;
  const avg = Array.from({ length: cols }, (_, k) => {
    let num = 0;
    let den = 0;
    m.values.forEach((row, i) => {
      if (row[k] !== null && row[k] !== undefined) {
        num += (row[k] as number) * m.sizes[i];
        den += m.sizes[i];
      }
    });
    return den ? num / den : null;
  });

  const cell = (v: number | null) => {
    if (v === null) return <td className="border border-border bg-surface-2/50" />;
    const a = Math.min(1, Math.max(0.06, v / 100));
    return (
      <td className="border border-border px-1 py-1 text-center font-mono text-[11px] tabular-nums" style={{ background: `color-mix(in oklab, var(--accent) calc(${a.toFixed(3)} * var(--heat-max, 85%)), transparent)` }}>
        {v.toFixed(0)}
      </td>
    );
  };

  return (
    <VizFrame title="Когортне утримання ShopFlow" caption="Рядок — когорта, стовпець — час від моменту входу. Чим темніша клітинка, тим більше клієнтів повернулося.">
      <div className="mb-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Крок часу">
        {MODES.map((x) => (
          <button key={x.id} type="button" role="tab" aria-selected={x.id === mode} onClick={() => setMode(x.id)} className={cn("rounded-lg border px-3 py-1.5 text-sm", x.id === mode ? "border-accent bg-accent/15 font-semibold" : "border-border hover:bg-surface-2")}>
            {x.title}
          </button>
        ))}
      </div>
      <p className="mb-3 text-xs text-muted">
        Когорта: {meta.cohort}. {meta.note}
      </p>
      <div className="max-h-[28rem] overflow-auto">
        <table className="w-full border-collapse text-xs">
          <thead className="sticky top-0 bg-surface">
            <tr>
              <th className="border border-border px-2 py-1 text-left">Когорта</th>
              <th className="border border-border px-2 py-1 text-right">Розмір</th>
              {Array.from({ length: cols - startCol }, (_, i) => (
                <th key={i} className="border border-border px-1 py-1 text-center font-mono">
                  {i + startCol}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {m.labels.map((label, i) => (
              <tr key={label}>
                <th scope="row" className="whitespace-nowrap border border-border px-2 py-1 text-left font-normal">
                  {label}
                </th>
                <td className="border border-border px-2 py-1 text-right font-mono tabular-nums">{m.sizes[i]}</td>
                {m.values[i].slice(startCol).map((v, k) => (
                  <Cell key={k} v={v} render={cell} />
                ))}
              </tr>
            ))}
            <tr>
              <th scope="row" className="border border-border px-2 py-1 text-left">
                У середньому
              </th>
              <td className="border border-border px-2 py-1 text-right font-mono tabular-nums">{m.sizes.reduce((a, b) => a + b, 0)}</td>
              {avg.slice(startCol).map((v, k) => (
                <Cell key={k} v={v} render={cell} />
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted">Стовпці — {meta.id === "day" ? "дні" : meta.id === "week" ? "тижні" : "місяці"} від моменту входу в когорту. Порожні клітинки — період ще не настав. «У середньому» — із зважуванням за розміром когорт.</p>
    </VizFrame>
  );
}

function Cell({ v, render }: { v: number | null; render: (v: number | null) => React.ReactNode }) {
  return <>{render(v)}</>;
}

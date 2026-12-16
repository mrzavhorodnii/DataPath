"use client";

import { useMemo, useState } from "react";
import { METRIC_BY_ID, METRICS, defaultValues, formatValue, type Verdict } from "@/lib/metrics/defs";
import { cn } from "@/lib/utils";
import { VizFrame } from "./VizFrame";
import { Plot, Slider } from "./stats/Plot";

const VERDICT: Record<Verdict, { label: string; cls: string }> = {
  bad: { label: "Погано", cls: "border-rose-500/60 bg-rose-500/10 text-rose-800 dark:text-rose-300" },
  ok: { label: "Середньо", cls: "border-amber-500/60 bg-amber-500/10 text-amber-800 dark:text-amber-300" },
  good: { label: "Добре", cls: "border-emerald-500/60 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300" },
  great: { label: "Чудово", cls: "border-sky-500/60 bg-sky-500/10 text-sky-800 dark:text-sky-300" },
  none: { label: "Універсального орієнтира немає", cls: "border-border bg-surface-2 text-muted" },
};

/** Калькулятор метрики: поля введення, миттєвий перерахунок, графік чутливості та оцінка «добре/погано» за орієнтирами. */
export default function MetricCalculator({ metric = "cr", switcher = false }: { metric?: string; switcher?: boolean }) {
  const [id, setId] = useState(METRIC_BY_ID.has(metric) ? metric : "cr");
  const def = METRIC_BY_ID.get(id)!;
  const [all, setAll] = useState<Record<string, Record<string, number>>>({});
  const values = all[id] ?? defaultValues(def);
  const value = def.compute(values);
  const verdict = Number.isFinite(value) ? def.verdict(value, values) : "none";

  const chart = useMemo(() => {
    const input = def.inputs.find((i) => i.key === def.chartInput)!;
    const base = values[input.key];
    const lo = Math.max(input.min, base === 0 ? 0 : base * 0.2);
    const hi = Math.min(input.max, Math.max(base * 2, lo + input.step * 10));
    const pts: [number, number][] = [];
    let yMin = Infinity;
    let yMax = -Infinity;
    for (let i = 0; i <= 60; i++) {
      const x = lo + ((hi - lo) * i) / 60;
      const y = def.compute({ ...values, [input.key]: x });
      if (Number.isFinite(y)) {
        pts.push([x, y]);
        yMin = Math.min(yMin, y);
        yMax = Math.max(yMax, y);
      }
    }
    return { input, lo, hi, pts, yMin, yMax };
  }, [def, values]);

  const set = (key: string, v: number) => setAll((s) => ({ ...s, [id]: { ...values, [key]: v } }));
  // графік малюємо від нуля до максимуму: так видно, наскільки метрика чутлива до параметра
  const yTop = chart.pts.length ? Math.max(chart.yMax, Number.isFinite(value) ? value : 0) * 1.1 || 1 : 1;
  const yShift = Math.min(0, chart.yMin);

  return (
    <VizFrame title={`Калькулятор: ${def.title}`} caption={def.formula}>
      {switcher && (
        <div className="mb-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Метрика">
          {METRICS.map((m) => (
            <button key={m.id} type="button" role="tab" aria-selected={m.id === id} onClick={() => setId(m.id)} className={cn("rounded-lg border px-2.5 py-1 text-xs", m.id === id ? "border-accent bg-accent/15 font-semibold" : "border-border hover:bg-surface-2")}>
              {m.title}
            </button>
          ))}
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div className="space-y-3">
          {def.inputs.map((i) => (
            <div key={i.key}>
              <Slider label={i.label} min={i.min} max={i.max} step={i.step} value={values[i.key]} onChange={(v) => set(i.key, v)} format={(v) => `${v.toLocaleString("uk-UA")}${i.unit ? ` ${i.unit}` : ""}`} />
            </div>
          ))}
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <p className="font-mono text-3xl font-bold tabular-nums" aria-live="polite">
              {formatValue(value, def.unit, def.decimals)}
            </p>
            <span className={cn("rounded-full border px-3 py-1 text-sm font-semibold", VERDICT[verdict].cls)}>{VERDICT[verdict].label}</span>
          </div>
          <p className="mt-2 text-sm">{def.interpret(value, values)}</p>
          <div className="mt-3">
            <Plot
              xDomain={[chart.lo, chart.hi]}
              yMax={yTop - yShift}
              lines={[{ pts: chart.pts.map(([x, y]) => [x, y - yShift] as [number, number]) }]}
              vlines={[{ x: values[chart.input.key], stroke: "#e11d48", label: "зараз" }]}
              fmtX={(v) => v.toLocaleString("uk-UA", { maximumFractionDigits: 1 })}
              xLabel={chart.input.label}
              height={170}
              label={`Як ${def.title} залежить від параметра «${chart.input.label}»`}
            />
            <p className="text-xs text-muted">Графік: як зміниться метрика, якщо змінювати лише «{chart.input.label}» (решта значень фіксована).</p>
          </div>
        </div>
      </div>
      <p className="mt-3 rounded-lg border border-border bg-surface-2 px-3 py-2 text-xs text-muted">
        <span className="font-semibold text-fg">Орієнтир. </span>
        {def.benchmark} Орієнтири — типові діапазони, а не норми: порівнюйте з власною історією та галуззю.
      </p>
    </VizFrame>
  );
}

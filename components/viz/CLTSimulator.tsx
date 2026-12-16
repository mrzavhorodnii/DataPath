"use client";

import { useMemo, useRef, useState } from "react";
import { makeRng, normPdf, randExp, randn, type Rng } from "@/lib/stats/core";
import { cn } from "@/lib/utils";
import { VizFrame, btn, btnPrimary } from "./VizFrame";
import { Plot, Slider, Stat, histogram } from "./stats/Plot";

type Source = "exponential" | "lognormal" | "uniform" | "bimodal" | "bernoulli";

interface SourceDef {
  id: Source;
  title: string;
  /** Теоретичні середнє і стандартне відхилення. */
  mean: number;
  sd: number;
  draw: (rng: Rng) => number;
  range: [number, number];
  note: string;
}

const SOURCES: SourceDef[] = [
  { id: "exponential", title: "Експоненційний", mean: 1, sd: 1, draw: (r) => randExp(r, 1), range: [0, 6], note: "Сильно скошено вправо: час між замовленнями." },
  {
    id: "lognormal",
    title: "Виручка (логнормальний)",
    mean: Math.exp(0.5 * 0.8 ** 2),
    sd: Math.sqrt((Math.exp(0.8 ** 2) - 1) * Math.exp(0.8 ** 2)),
    draw: (r) => Math.exp(0.8 * randn(r)),
    range: [0, 8],
    note: "Важкий хвіст: як чеки в магазині. Середнє за малою вибіркою нестабільне.",
  },
  { id: "uniform", title: "Рівномірний", mean: 0.5, sd: Math.sqrt(1 / 12), draw: (r) => r(), range: [0, 1], note: "Плоский: усі значення рівноймовірні." },
  { id: "bimodal", title: "Два горби", mean: 0.5, sd: Math.sqrt(0.0625 + 0.0036), draw: (r) => (r() < 0.5 ? 0.25 + 0.06 * randn(r) : 0.75 + 0.06 * randn(r)), range: [0, 1], note: "Дві групи користувачів з різною поведінкою." },
  { id: "bernoulli", title: "Конверсія 10% (0/1)", mean: 0.1, sd: Math.sqrt(0.09), draw: (r) => (r() < 0.1 ? 1 : 0), range: [0, 1], note: "Купив чи ні: лише два значення." },
];

export default function CLTSimulator({ initial = "lognormal" }: { initial?: string }) {
  const [sourceId, setSourceId] = useState<Source>((SOURCES.find((s) => s.id === initial)?.id ?? "lognormal") as Source);
  const [n, setN] = useState(30);
  const [means, setMeans] = useState<number[]>([]);
  const rngRef = useRef<Rng>(makeRng(2024));
  const source = SOURCES.find((s) => s.id === sourceId)!;

  const sourceBars = useMemo(() => {
    const rng = makeRng(99);
    const xs = Array.from({ length: 20000 }, () => source.draw(rng));
    const bins = source.id === "bernoulli" ? 2 : 40;
    const [lo, hi] = source.range;
    return source.id === "bernoulli"
      ? [
          { x0: -0.05, x1: 0.05, h: 0.9 * 10 },
          { x0: 0.95, x1: 1.05, h: 0.1 * 10 },
        ]
      : histogram(xs, lo, hi, bins);
  }, [source]);

  const se = source.sd / Math.sqrt(n);
  const sampleView = useMemo(() => {
    const lo = source.mean - 4 * (source.sd / Math.sqrt(Math.max(1, n)));
    const hi = source.mean + 4 * (source.sd / Math.sqrt(Math.max(1, n)));
    const bars = histogram(means, lo, hi, 36);
    const pts: [number, number][] = [];
    for (let i = 0; i <= 200; i++) {
      const x = lo + ((hi - lo) * i) / 200;
      pts.push([x, normPdf(x, source.mean, se)]);
    }
    const yMax = Math.max(normPdf(source.mean, source.mean, se), ...bars.map((b) => b.h)) * 1.1;
    return { lo, hi, bars, pts, yMax };
  }, [means, n, se, source]);

  const add = (count: number) => {
    const rng = rngRef.current;
    const batch: number[] = [];
    for (let i = 0; i < count; i++) {
      let s = 0;
      for (let j = 0; j < n; j++) s += source.draw(rng);
      batch.push(s / n);
    }
    setMeans((m) => [...m, ...batch]);
  };

  const reset = () => setMeans([]);
  const empMean = means.length ? means.reduce((a, b) => a + b, 0) / means.length : null;
  const empSd = means.length > 1 && empMean !== null ? Math.sqrt(means.reduce((a, b) => a + (b - empMean) ** 2, 0) / (means.length - 1)) : null;
  const fmt = (v: number) => v.toLocaleString("uk-UA", { maximumFractionDigits: 3 });

  return (
    <VizFrame title="Центральна гранична теорема" caption="Беремо багато вибірок по n значень, рахуємо середнє кожної і дивимося на гістограму цих середніх. Чим більше n, тим ближче вона до дзвона — якою б не була вихідна форма.">
      <div className="mb-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Вихідний розподіл">
        {SOURCES.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={s.id === sourceId}
            onClick={() => {
              setSourceId(s.id);
              reset();
            }}
            className={cn("rounded-lg border px-3 py-1.5 text-sm", s.id === sourceId ? "border-accent bg-accent/15 font-semibold" : "border-border hover:bg-surface-2")}
          >
            {s.title}
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <p className="mb-1 text-xs font-semibold text-muted">Вихідні дані (форма одного спостереження)</p>
          <Plot xDomain={[source.range[0] - (source.id === "bernoulli" ? 0.15 : 0), source.range[1] + (source.id === "bernoulli" ? 0.15 : 0)]} yMax={Math.max(...sourceBars.map((b) => b.h)) * 1.1} bars={sourceBars} vlines={[{ x: source.mean, label: "середнє", stroke: "#e11d48" }]} height={190} label={`Вихідний розподіл: ${source.title}`} />
          <p className="mt-1 text-xs text-muted">{source.note}</p>
        </div>
        <div>
          <p className="mb-1 text-xs font-semibold text-muted">Середні за {fmt(means.length)} вибірками з {n} значень</p>
          <Plot xDomain={[sampleView.lo, sampleView.hi]} yMax={sampleView.yMax} bars={sampleView.bars} lines={[{ pts: sampleView.pts, stroke: "#e11d48" }]} vlines={[{ x: source.mean, stroke: "var(--muted)", dash: "2 3" }]} height={190} label="Гістограма вибіркових середніх з теоретичною нормальною кривою" />
          <p className="mt-1 text-xs text-muted">Червона лінія — нормальний розподіл із середнім μ і стандартною похибкою σ/√n.</p>
        </div>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="space-y-3">
          <Slider
            label="n — розмір кожної вибірки"
            min={1}
            max={200}
            step={1}
            value={n}
            onChange={(v) => {
              setN(v);
              reset();
            }}
          />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => add(1)} className={btn}>
              +1 вибірка
            </button>
            <button type="button" onClick={() => add(100)} className={btn}>
              +100
            </button>
            <button type="button" onClick={() => add(1000)} className={btnPrimary}>
              +1000
            </button>
            <button type="button" onClick={reset} className={btn}>
              Скидання
            </button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="μ (теорія)" value={fmt(source.mean)} />
          <Stat label="Середнє середніх" value={empMean === null ? "—" : fmt(empMean)} />
          <Stat label="σ/√n (теорія)" value={fmt(se)} hint="стандартна похибка" />
          <Stat label="Розкид середніх" value={empSd === null ? "—" : fmt(empSd)} hint="за симуляцією" />
        </div>
      </div>
    </VizFrame>
  );
}

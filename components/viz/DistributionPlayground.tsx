"use client";

import { useMemo, useState } from "react";
import { binomPmf, expPdf, lognormPdf, makeRng, normPdf, poissonPmf, randBinomial, randExp, randn } from "@/lib/stats/core";
import { cn } from "@/lib/utils";
import { VizFrame, btn } from "./VizFrame";
import { Plot, Slider, Stat, histogram, type Bar, type Line } from "./stats/Plot";

type Kind = "normal" | "binomial" | "poisson" | "exponential" | "lognormal";

interface Param {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
}

interface Dist {
  id: Kind;
  title: string;
  discrete: boolean;
  params: Param[];
  note: string;
  where: string;
}

const DISTS: Dist[] = [
  {
    id: "normal",
    title: "Нормальний",
    discrete: false,
    params: [
      { key: "mu", label: "μ — середнє", min: -5, max: 5, step: 0.1, value: 0 },
      { key: "sigma", label: "σ — стандартне відхилення", min: 0.3, max: 3, step: 0.1, value: 1 },
    ],
    note: "Дзвін, симетричний навколо μ. У діапазоні μ ± 2σ лежить близько 95% значень. Так розподілені середні за вибірками (ЦГТ).",
    where: "Сума багатьох дрібних незалежних чинників: зріст, похибка вимірювання, середній чек за великою вибіркою.",
  },
  {
    id: "binomial",
    title: "Біноміальний",
    discrete: true,
    params: [
      { key: "n", label: "n — кількість спроб", min: 1, max: 100, step: 1, value: 20 },
      { key: "p", label: "p — імовірність успіху", min: 0.02, max: 0.98, step: 0.01, value: 0.3 },
    ],
    note: "Кількість успіхів у n незалежних спробах з однаковою імовірністю p. Середнє np, розкид √(np(1−p)).",
    where: "Скільки з 20 відвідувачів купить товар, якщо конверсія 30%; кількість конверсій у групі A/B-тесту.",
  },
  {
    id: "poisson",
    title: "Пуассона",
    discrete: true,
    params: [{ key: "lambda", label: "λ — середня кількість подій", min: 0.5, max: 30, step: 0.5, value: 4 }],
    note: "Кількість рідкісних незалежних подій за фіксований інтервал. Середнє і дисперсія дорівнюють λ.",
    where: "Скільки замовлень надходить за хвилину, скільки звернень у підтримку за годину.",
  },
  {
    id: "exponential",
    title: "Експоненційний",
    discrete: false,
    params: [{ key: "lambda", label: "λ — інтенсивність", min: 0.2, max: 3, step: 0.1, value: 1 }],
    note: "Час очікування до наступної події пуассонівського потоку. Середнє 1/λ, медіана ln2/λ ≈ 0,69/λ — менша за середнє.",
    where: "Час між двома замовленнями, час до відмови, пауза між кліками.",
  },
  {
    id: "lognormal",
    title: "Логнормальний",
    discrete: false,
    params: [
      { key: "mu", label: "μ — середнє логарифма", min: 0, max: 3, step: 0.1, value: 1 },
      { key: "sigma", label: "σ — розкид логарифма", min: 0.1, max: 1.2, step: 0.05, value: 0.6 },
    ],
    note: "Розподіл додатної величини, логарифм якої нормальний. Важкий правий хвіст: середнє помітно більше за медіану.",
    where: "Виручка і чек, ціни, зарплати, тривалість сесій. Ефекти множаться, а не додаються — тому логарифм «випрямляє» дані.",
  },
];

const fmt = (n: number, d = 2) => n.toLocaleString("uk-UA", { maximumFractionDigits: d });

function moments(kind: Kind, p: Record<string, number>) {
  switch (kind) {
    case "normal":
      return { mean: p.mu, sd: p.sigma, median: p.mu };
    case "binomial":
      return { mean: p.n * p.p, sd: Math.sqrt(p.n * p.p * (1 - p.p)), median: Math.round(p.n * p.p) };
    case "poisson":
      return { mean: p.lambda, sd: Math.sqrt(p.lambda), median: Math.floor(p.lambda + 1 / 3 - 0.02 / p.lambda) };
    case "exponential":
      return { mean: 1 / p.lambda, sd: 1 / p.lambda, median: Math.LN2 / p.lambda };
    case "lognormal": {
      const v = (Math.exp(p.sigma ** 2) - 1) * Math.exp(2 * p.mu + p.sigma ** 2);
      return { mean: Math.exp(p.mu + p.sigma ** 2 / 2), sd: Math.sqrt(v), median: Math.exp(p.mu) };
    }
  }
}

function sampleOne(kind: Kind, p: Record<string, number>, rng: () => number): number {
  switch (kind) {
    case "normal":
      return p.mu + p.sigma * randn(rng);
    case "binomial":
      return randBinomial(rng, p.n, p.p);
    case "poisson": {
      // метод Кнута для малих λ, для великих — нормальне наближення
      if (p.lambda > 20) return Math.max(0, Math.round(p.lambda + Math.sqrt(p.lambda) * randn(rng)));
      const L = Math.exp(-p.lambda);
      let k = 0;
      let prod = 1;
      do {
        k++;
        prod *= rng();
      } while (prod > L);
      return k - 1;
    }
    case "exponential":
      return randExp(rng, p.lambda);
    case "lognormal":
      return Math.exp(p.mu + p.sigma * randn(rng));
  }
}

export default function DistributionPlayground({ initial = "normal" }: { initial?: string }) {
  const [kind, setKind] = useState<Kind>((DISTS.find((d) => d.id === initial)?.id ?? "normal") as Kind);
  const dist = DISTS.find((d) => d.id === kind)!;
  const [values, setValues] = useState<Record<string, Record<string, number>>>(() =>
    Object.fromEntries(DISTS.map((d) => [d.id, Object.fromEntries(d.params.map((p) => [p.key, p.value]))])),
  );
  const [sample, setSample] = useState<number[]>([]);
  const [seed, setSeed] = useState(1);
  const p = values[kind];
  const m = moments(kind, p);

  const view = useMemo(() => {
    let lo: number;
    let hi: number;
    switch (kind) {
      case "normal":
        lo = p.mu - 4 * p.sigma;
        hi = p.mu + 4 * p.sigma;
        break;
      case "binomial":
        lo = 0;
        hi = p.n;
        break;
      case "poisson":
        lo = 0;
        hi = Math.ceil(p.lambda + 5 * Math.sqrt(p.lambda) + 3);
        break;
      case "exponential":
        lo = 0;
        hi = 6 / p.lambda;
        break;
      case "lognormal":
        lo = 0;
        hi = Math.exp(p.mu + 3 * p.sigma) * 1.2;
        break;
    }
    const bars: Bar[] = [];
    const lines: Line[] = [];
    let yMax = 0;
    if (dist.discrete) {
      const from = Math.max(0, Math.floor(lo));
      const to = Math.ceil(hi);
      for (let k = from; k <= to; k++) {
        const h = kind === "binomial" ? binomPmf(k, p.n, p.p) : poissonPmf(k, p.lambda);
        bars.push({ x0: k - 0.4, x1: k + 0.4, h });
        yMax = Math.max(yMax, h);
      }
    } else {
      const pts: [number, number][] = [];
      for (let i = 0; i <= 240; i++) {
        const x = lo + ((hi - lo) * i) / 240;
        const y = kind === "normal" ? normPdf(x, p.mu, p.sigma) : kind === "exponential" ? expPdf(x, p.lambda) : lognormPdf(x, p.mu, p.sigma);
        pts.push([x, y]);
        yMax = Math.max(yMax, y);
      }
      lines.push({ pts });
    }
    // емпірична гістограма вибірки (в тих самих одиницях: імовірність або щільність)
    let sampleBars: Bar[] = [];
    if (sample.length) {
      if (dist.discrete) {
        const counts = new Map<number, number>();
        for (const v of sample) counts.set(v, (counts.get(v) ?? 0) + 1);
        sampleBars = [...counts.entries()].map(([k, c]) => ({ x0: k - 0.4, x1: k + 0.4, h: c / sample.length, fill: "#f59e0b" }));
      } else {
        sampleBars = histogram(sample, lo, hi, 40).map((b) => ({ ...b, fill: "#f59e0b" }));
      }
      yMax = Math.max(yMax, ...sampleBars.map((b) => b.h));
    }
    return { lo, hi, bars, lines, sampleBars, yMax: yMax * 1.1 };
  }, [kind, p, dist.discrete, sample]);

  const draw = () => {
    const rng = makeRng(seed * 977 + 13);
    setSample(Array.from({ length: 1000 }, () => sampleOne(kind, p, rng)));
    setSeed((s) => s + 1);
  };

  const sampleMean = sample.length ? sample.reduce((a, b) => a + b, 0) / sample.length : null;
  const sortedSample = sample.length ? [...sample].sort((a, b) => a - b) : [];
  const sampleMedian = sortedSample.length ? sortedSample[Math.floor(sortedSample.length / 2)] : null;

  return (
    <VizFrame title="Розподіли: покрутіть параметри" caption="Оберіть розподіл, змінюйте параметри й порівняйте теоретичну криву з вибіркою з 1000 випадкових значень.">
      <div className="mb-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Розподіл">
        {DISTS.map((d) => (
          <button
            key={d.id}
            type="button"
            role="tab"
            aria-selected={d.id === kind}
            onClick={() => {
              setKind(d.id);
              setSample([]);
            }}
            className={cn("rounded-lg border px-3 py-1.5 text-sm", d.id === kind ? "border-accent bg-accent/15 font-semibold" : "border-border hover:bg-surface-2")}
          >
            {d.title}
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="space-y-3">
          {dist.params.map((pr) => (
            <Slider
              key={pr.key}
              label={pr.label}
              min={pr.min}
              max={pr.max}
              step={pr.step}
              value={p[pr.key]}
              onChange={(v) => {
                setValues((all) => ({ ...all, [kind]: { ...all[kind], [pr.key]: v } }));
                setSample([]);
              }}
            />
          ))}
          <button type="button" onClick={draw} className={btn}>
            Згенерувати 1000 значень
          </button>
        </div>
        <div>
          <Plot
            xDomain={[view.lo, view.hi]}
            yMax={view.yMax}
            bars={[...view.bars, ...view.sampleBars.map((b) => ({ ...b, x0: b.x0 + (dist.discrete ? 0.08 : 0), x1: b.x1 }))]}
            lines={view.lines}
            vlines={[
              { x: m.mean, label: "середнє", stroke: "#e11d48" },
              { x: m.median, label: "медіана", stroke: "#0f766e", dash: "2 3" },
            ]}
            label={`Графік: ${dist.title} розподіл`}
            xLabel={dist.discrete ? "значення" : "x"}
          />
          <p className="mt-1 text-xs text-muted">{sample.length ? "Бурштинові стовпчики — випадкова вибірка, крива чи сині стовпчики — теорія." : "Натисніть «Згенерувати», щоб накласти випадкову вибірку."}</p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Середнє (теорія)" value={fmt(m.mean)} hint={sampleMean !== null ? `у вибірці ${fmt(sampleMean)}` : undefined} />
        <Stat label="Медіана" value={fmt(m.median)} hint={sampleMedian !== null ? `у вибірці ${fmt(sampleMedian)}` : undefined} />
        <Stat label="Стандартне відхилення" value={fmt(m.sd)} />
        <Stat label="Середнє / медіана" value={m.median ? fmt(m.mean / m.median) : "—"} hint={m.mean / m.median > 1.15 ? "хвіст праворуч: середнє «бреше»" : "майже симетрично"} />
      </div>
      <p className="mt-3 text-sm">{dist.note}</p>
      <p className="mt-1 text-sm text-muted">
        <span className="font-semibold text-fg">Де трапляється: </span>
        {dist.where}
      </p>
    </VizFrame>
  );
}

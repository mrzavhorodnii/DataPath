"use client";

import { useRef, useState } from "react";
import { makeRng, normInv, randBinomial, type Rng } from "@/lib/stats/core";
import { VizFrame, btn, btnPrimary } from "./VizFrame";
import { Slider, Stat } from "./stats/Plot";

interface Interval {
  lo: number;
  hi: number;
  covers: boolean;
}

const W = 640;
const H = 300;

/** 95%-й довірчий інтервал не «ловить» істину в 5% випадків: симуляція повторює опитування багато разів. */
export default function CISimulator() {
  const [p, setP] = useState(0.12);
  const [n, setN] = useState(400);
  const [level, setLevel] = useState(0.95);
  const [items, setItems] = useState<Interval[]>([]);
  const [total, setTotal] = useState({ runs: 0, covered: 0 });
  const rngRef = useRef<Rng>(makeRng(11));

  const reset = () => {
    setItems([]);
    setTotal({ runs: 0, covered: 0 });
  };

  const run = (count: number) => {
    const rng = rngRef.current;
    const z = normInv(1 - (1 - level) / 2);
    const batch: Interval[] = [];
    let covered = 0;
    for (let i = 0; i < count; i++) {
      const phat = randBinomial(rng, n, p) / n;
      const se = Math.sqrt((phat * (1 - phat)) / n);
      const lo = phat - z * se;
      const hi = phat + z * se;
      const ok = lo <= p && p <= hi;
      if (ok) covered++;
      batch.push({ lo, hi, covers: ok });
    }
    setItems((old) => [...old, ...batch].slice(-60));
    setTotal((t) => ({ runs: t.runs + count, covered: t.covered + covered }));
  };

  const z = normInv(1 - (1 - level) / 2);
  const half = z * Math.sqrt((p * (1 - p)) / n);
  const lo = Math.max(0, p - 4 * Math.sqrt((p * (1 - p)) / n) * Math.max(1, z / 1.96));
  const hi = p + 4 * Math.sqrt((p * (1 - p)) / n) * Math.max(1, z / 1.96);
  const sx = (v: number) => 10 + ((v - lo) / (hi - lo)) * (W - 20);
  const rowH = H / 60;

  return (
    <VizFrame title="Що означає «95% довірчий інтервал»" caption="Кожна горизонтальна лінія — інтервал за однією новою вибіркою. Вертикаль — справжня конверсія (у житті її не знають). Червоні інтервали істину не накрили.">
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="space-y-3">
          <Slider label="Справжня конверсія p" min={0.02} max={0.5} step={0.01} value={p} onChange={(v) => { setP(v); reset(); }} format={(v) => `${(v * 100).toFixed(0)}%`} />
          <Slider label="Розмір вибірки n" min={50} max={3000} step={50} value={n} onChange={(v) => { setN(v); reset(); }} />
          <Slider label="Рівень довіри" min={0.8} max={0.99} step={0.01} value={level} onChange={(v) => { setLevel(v); reset(); }} format={(v) => `${(v * 100).toFixed(0)}%`} />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => run(1)} className={btn}>
              +1 вибірка
            </button>
            <button type="button" onClick={() => run(20)} className={btn}>
              +20
            </button>
            <button type="button" onClick={() => run(500)} className={btnPrimary}>
              +500
            </button>
            <button type="button" onClick={reset} className={btn}>
              Скидання
            </button>
          </div>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Довірчі інтервали за повторними вибірками">
          <line x1={sx(p)} x2={sx(p)} y1={0} y2={H} stroke="var(--fg)" strokeDasharray="4 3" />
          {items.map((it, i) => {
            const y = H - (items.length - i) * rowH + rowH / 2;
            return <line key={i} x1={sx(Math.max(lo, it.lo))} x2={sx(Math.min(hi, it.hi))} y1={y} y2={y} stroke={it.covers ? "var(--accent)" : "#e11d48"} strokeWidth={2} strokeLinecap="round" />;
          })}
        </svg>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Stat label="Половина ширини інтервалу" value={`± ${(half * 100).toFixed(2)} п.п.`} hint="z · √(p(1−p)/n)" />
        <Stat label="Проведено вибірок" value={total.runs.toLocaleString("uk-UA")} />
        <Stat label="Накрили істину" value={total.runs ? `${((total.covered / total.runs) * 100).toFixed(1)}%` : "—"} hint={`очікування ≈ ${(level * 100).toFixed(0)}%`} />
      </div>
      <p className="mt-3 text-sm text-muted">Рівень довіри — властивість методу, а не конкретного інтервалу: за багаторазового повторення близько 95% побудованих інтервалів накриють справжнє значення.</p>
    </VizFrame>
  );
}

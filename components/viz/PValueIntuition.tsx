"use client";

import { useMemo, useRef, useState } from "react";
import { makeRng, randBinomial, zTestProportions, type Rng } from "@/lib/stats/core";
import { VizFrame, btn, btnPrimary } from "./VizFrame";
import { Plot, Slider, Stat, type Bar } from "./stats/Plot";

const fmtPct = (v: number, d = 2) => `${(v * 100).toLocaleString("uk-UA", { maximumFractionDigits: d })}%`;

/**
 * Симуляція сенсу p-value: що було б, якби між A і B насправді не було різниці (A/A-тести),
 * і як часто випадковість давала б розбіжність не меншу за спостережувану.
 */
export default function PValueIntuition({ n: n0 = 1600, rateA = 11.3, rateB = 14.0 }: { n?: number; rateA?: number; rateB?: number }) {
  const [n, setN] = useState(n0);
  const [a, setA] = useState(rateA);
  const [b, setB] = useState(rateB);
  const [diffs, setDiffs] = useState<number[]>([]);
  const rngRef = useRef<Rng>(makeRng(7));

  const xA = Math.round((n * a) / 100);
  const xB = Math.round((n * b) / 100);
  const test = zTestProportions(n, xA, n, xB);
  const pooled = (xA + xB) / (2 * n);
  const obs = Math.abs(test.diff);

  const reset = () => setDiffs([]);
  const run = (count: number) => {
    const rng = rngRef.current;
    const batch: number[] = [];
    for (let i = 0; i < count; i++) batch.push((randBinomial(rng, n, pooled) - randBinomial(rng, n, pooled)) / n);
    setDiffs((d) => [...d, ...batch]);
  };

  const sd = Math.sqrt((2 * pooled * (1 - pooled)) / n);
  const range = Math.max(4 * sd, obs * 1.15);
  const { bars, yMax, extreme } = useMemo(() => {
    const bins = 41;
    const w = (2 * range) / bins;
    const counts = new Array<number>(bins).fill(0);
    let ext = 0;
    for (const d of diffs) {
      const i = Math.floor((d + range) / w);
      if (i >= 0 && i < bins) counts[i]++;
      if (Math.abs(d) >= obs) ext++;
    }
    const total = diffs.length || 1;
    const bs: Bar[] = counts.map((c, i) => {
      const center = -range + (i + 0.5) * w;
      return { x0: -range + i * w, x1: -range + (i + 1) * w, h: c / total, fill: Math.abs(center) >= obs ? "#e11d48" : "var(--accent)" };
    });
    return { bars: bs, yMax: Math.max(0.02, ...bs.map((x) => x.h)) * 1.15, extreme: ext };
  }, [diffs, range, obs]);

  const simP = diffs.length ? extreme / diffs.length : null;

  return (
    <VizFrame
      title="Що насправді означає p-value"
      caption="Уявіть, що нова версія нічим не краща за стару, і повторюйте експеримент знову і знову. Червоні стовпчики — випадки, коли випадковість дала різницю не меншу за вашу."
    >
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="space-y-3">
          <Slider label="Користувачів у кожній групі" min={200} max={6000} step={100} value={n} onChange={(v) => { setN(v); reset(); }} format={(v) => v.toLocaleString("uk-UA")} />
          <Slider label="Конверсия A, %" min={2} max={30} step={0.1} value={a} onChange={(v) => { setA(v); reset(); }} format={(v) => v.toFixed(1)} />
          <Slider label="Конверсия B, %" min={2} max={30} step={0.1} value={b} onChange={(v) => { setB(v); reset(); }} format={(v) => v.toFixed(1)} />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => run(1)} className={btn}>
              +1 експеримент
            </button>
            <button type="button" onClick={() => run(100)} className={btn}>
              +100
            </button>
            <button type="button" onClick={() => run(2000)} className={btnPrimary}>
              +2000
            </button>
            <button type="button" onClick={reset} className={btn}>
              Скинути
            </button>
          </div>
        </div>
        <div>
          <Plot
            xDomain={[-range, range]}
            yMax={yMax}
            bars={bars}
            vlines={[
              { x: -obs, stroke: "#e11d48", label: "−спостережувана" },
              { x: obs, stroke: "#e11d48", label: "спостережувана" },
            ]}
            fmtX={(v) => `${(v * 100).toFixed(1)} п.п.`}
            label="Розподіл різниці конверсій в експериментах без реального ефекту"
            xLabel="різниця B − A за відсутності ефекту"
          />
          <p className="mt-1 text-xs text-muted">
            {diffs.length ? `Проведено ${diffs.length.toLocaleString("uk-UA")} експериментів «нічого не змінилося».` : "Запустіть експерименти, щоб побачити, як виглядає «просто випадковість»."}
          </p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Спостережувана різниця" value={`${(test.diff * 100).toFixed(2)} п.п.`} hint={`${fmtPct(test.pA)} → ${fmtPct(test.pB)}`} />
        <Stat label="z-статистика" value={test.z.toFixed(2)} />
        <Stat label="p-value за формулою" value={test.p < 0.0001 ? "< 0,0001" : test.p.toFixed(4).replace(".", ",")} />
        <Stat label="Частка червоних у симуляції" value={simP === null ? "—" : simP.toFixed(4).replace(".", ",")} hint={simP === null ? undefined : `${extreme} из ${diffs.length}`} />
      </div>
      <p className="mt-3 text-sm">
        p-value — це і є частка «порожніх» експериментів, що дали таку саму або сильнішу розбіжність. Якщо вона мала, випадковість погано пояснює результат; якщо велика — пояснює цілком добре.
        {test.p < 0.05 ? " Тут p < 0,05: результат незвичний для світу без ефекту." : " Тут p ≥ 0,05: світ без ефекту легко міг би дати таку різницю."}
      </p>
    </VizFrame>
  );
}

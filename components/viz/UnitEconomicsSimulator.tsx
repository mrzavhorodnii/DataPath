"use client";

import { useState } from "react";
import { VizFrame } from "./VizFrame";
import { Plot, Slider, Stat } from "./stats/Plot";

const fmt = (n: number) => Math.round(n).toLocaleString("uk-UA");

/** Юніт-економіка клієнта: CAC, ARPU, маржа і відтік → LTV, LTV/CAC і термін окупності. */
export default function UnitEconomicsSimulator() {
  const [cac, setCac] = useState(1200);
  const [arpu, setArpu] = useState(300);
  const [margin, setMargin] = useState(70);
  const [churn, setChurn] = useState(6);

  const monthly = arpu * (margin / 100);
  const ltv = monthly / (churn / 100);
  const ratio = ltv / cac;
  const months = 36;

  // накопичений валовий прибуток на одного залученого клієнта: сума monthly × (1 − churn)^t
  const pts: [number, number][] = [];
  let acc = 0;
  let payback: number | null = null;
  for (let t = 1; t <= months; t++) {
    acc += monthly * Math.pow(1 - churn / 100, t - 1);
    pts.push([t, acc]);
    if (payback === null && acc >= cac) payback = t;
  }
  const yMax = Math.max(cac, acc, ltv) * 1.1;
  const verdict = ratio < 1 ? "Клієнт збитковий: залучення не окупається за весь час життя." : ratio < 3 ? "Окупається, але запас міцності невеликий (орієнтир LTV/CAC ≥ 3)." : ratio < 5 ? "Здорова юніт-економіка." : "Дуже висока віддача: можливо, варто посилити маркетинг.";

  return (
    <VizFrame title="Симулятор юніт-економіки" caption="Змінюйте CAC, ARPU, маржу і відтік — дивіться, як змінюються LTV, LTV/CAC і термін окупності.">
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <div className="space-y-3">
          <Slider label="CAC — вартість залучення" min={100} max={10000} step={50} value={cac} onChange={setCac} format={(v) => `${fmt(v)} ₴`} />
          <Slider label="ARPU на місяць" min={50} max={3000} step={10} value={arpu} onChange={setArpu} format={(v) => `${fmt(v)} ₴`} />
          <Slider label="Маржа" min={10} max={95} step={1} value={margin} onChange={setMargin} format={(v) => `${v}%`} />
          <Slider label="Відтік на місяць (churn)" min={1} max={30} step={0.5} value={churn} onChange={setChurn} format={(v) => `${v}%`} />
        </div>
        <div>
          <Plot
            xDomain={[1, months]}
            yMax={yMax}
            lines={[{ pts }, { pts: [[1, cac], [months, cac]], stroke: "#e11d48", dash: "5 3" }, { pts: [[1, ltv], [months, ltv]], stroke: "var(--muted)", dash: "2 3" }]}
            vlines={payback ? [{ x: payback, stroke: "#0f766e", label: `окупність: ${payback} міс.` }] : []}
            xLabel="місяці життя клієнта"
            height={200}
            label="Накопичений валовий прибуток на клієнта і CAC"
          />
          <p className="text-xs text-muted">Синя крива — накопичений валовий прибуток на одного залученого клієнта (з урахуванням відтоку). Червона лінія — CAC, сіра — LTV (межа кривої).</p>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="LTV" value={`${fmt(ltv)} ₴`} hint="ARPU × маржа / churn" />
        <Stat label="LTV/CAC" value={`${ratio.toFixed(2)}×`} hint="орієнтир ≥ 3" />
        <Stat label="Термін окупності" value={payback ? `${payback} міс.` : `> ${months} міс.`} hint={`проста оцінка: ${(cac / monthly).toFixed(1)} міс.`} />
        <Stat label="Час життя" value={`${(100 / churn).toFixed(1)} міс.`} hint="1 / churn" />
      </div>
      <p className="mt-3 text-sm">{verdict}</p>
    </VizFrame>
  );
}

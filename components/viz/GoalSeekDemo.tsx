"use client";

import { useMemo, useState } from "react";
import { VizFrame, btn } from "./VizFrame";
import { Slider, Stat } from "./stats/Plot";

/** Підбір параметра: прибуток = (ціна − собівартість) · обсяг − постійні витрати; шукаємо ціну під цільовий прибуток. */
export default function GoalSeekDemo() {
  const [target, setTarget] = useState(500000);
  const [cost, setCost] = useState(3500);
  const [volume, setVolume] = useState(400);
  const [fixed, setFixed] = useState(600000);
  const [steps, setSteps] = useState(0);

  const profit = (price: number) => (price - cost) * volume - fixed;

  const trace = useMemo(() => {
    // Метод поділу відрізка навпіл, як робить «Підбір параметра»: на кожному кроці звужуємо інтервал ціни.
    let lo = cost;
    let hi = cost * 5;
    const rows: { price: number; profit: number }[] = [];
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      const p = profit(mid);
      rows.push({ price: mid, profit: p });
      if (Math.abs(p - target) < 0.5) break;
      if (p < target) lo = mid;
      else hi = mid;
    }
    return rows;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, cost, volume, fixed]);

  const shown = trace.slice(0, Math.max(1, steps || trace.length));
  const last = shown[shown.length - 1];
  const exact = (target + fixed) / volume + cost;

  return (
    <VizFrame title="Підбір параметра: яка потрібна ціна" caption="Excel підбирає значення однієї клітинки, щоб формула в іншій клітинці дорівнювала цілі. Тут — те саме покроково на моделі прибутку.">
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="space-y-3">
          <Slider label="Ціль: прибуток" min={0} max={2000000} step={50000} value={target} onChange={(v) => { setTarget(v); setSteps(0); }} format={(v) => `${v.toLocaleString("uk-UA")} ₴`} />
          <Slider label="Собівартість одиниці" min={1000} max={6000} step={100} value={cost} onChange={(v) => { setCost(v); setSteps(0); }} format={(v) => `${v.toLocaleString("uk-UA")} ₴`} />
          <Slider label="Обсяг продажів, шт." min={100} max={1000} step={10} value={volume} onChange={(v) => { setVolume(v); setSteps(0); }} />
          <Slider label="Постійні витрати" min={0} max={1500000} step={50000} value={fixed} onChange={(v) => { setFixed(v); setSteps(0); }} format={(v) => `${v.toLocaleString("uk-UA")} ₴`} />
          <div className="flex gap-2">
            <button type="button" className={btn} onClick={() => setSteps((s) => Math.min(trace.length, (s || 0) + 1))}>
              Наступна ітерація
            </button>
            <button type="button" className={btn} onClick={() => setSteps(0)}>
              Показати все
            </button>
          </div>
        </div>
        <div>
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Знайдена ціна" value={`${Math.round(last.price).toLocaleString("uk-UA")} ₴`} />
            <Stat label="Прибуток за нею" value={`${Math.round(last.profit).toLocaleString("uk-UA")} ₴`} />
            <Stat label="Точний розв’язок" value={`${Math.round(exact).toLocaleString("uk-UA")} ₴`} hint="формула: (ціль + постійні)/обсяг + собівартість" />
          </div>
          <div className="mt-3 max-h-48 overflow-auto rounded-lg border border-border">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-surface-2 text-left">
                <tr>
                  <th className="px-2 py-1">Ітерація</th>
                  <th className="px-2 py-1 text-right">Пробна ціна</th>
                  <th className="px-2 py-1 text-right">Прибуток</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r, i) => (
                  <tr key={i} className="border-t border-border">
                    <td className="px-2 py-0.5">{i + 1}</td>
                    <td className="px-2 py-0.5 text-right tabular-nums">{r.price.toLocaleString("uk-UA", { maximumFractionDigits: 1 })}</td>
                    <td className="px-2 py-0.5 text-right tabular-nums">{Math.round(r.profit).toLocaleString("uk-UA")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </VizFrame>
  );
}

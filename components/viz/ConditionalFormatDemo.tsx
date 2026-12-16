"use client";

import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { VizFrame } from "./VizFrame";
import { Slider } from "./stats/Plot";

/** Виручка виконаних замовлень за категоріями ShopFlow (млн ₴) і валова маржа (%). */
const ROWS: [string, number, number, number][] = [
  ["Електроніка", 60.2, 37.4, 25.4],
  ["Одяг і взуття", 51.6, 31.5, 47.3],
  ["Спорт і відпочинок", 11.0, 6.9, 44.4],
  ["Дім і кухня", 6.9, 4.8, 49.6],
  ["Краса", 5.8, 4.4, 62.0],
  ["Дітям", 3.8, 2.3, 50.1],
  ["Книги", 1.7, 1.1, 40.7],
];

type Rule = "greater" | "top" | "scale" | "bars" | "formula";

const RULES: { id: Rule; label: string; hint: string }[] = [
  { id: "greater", label: "Більше значення", hint: "Головна → Умовне форматування → Правила виділення клітинок → Більше…" },
  { id: "top", label: "Перші N", hint: "Правила відбору перших і останніх значень → Перші 10 елементів…" },
  { id: "scale", label: "Колірна шкала", hint: "Колірні шкали: мінімум, середина і максимум фарбуються градієнтом." },
  { id: "bars", label: "Гістограми", hint: "Гістограми: довжина смуги всередині клітинки пропорційна значенню." },
  { id: "formula", label: "Формула", hint: "Створити правило → Використовувати формулу: =$D2<45 — підсвітить весь рядок." },
];

const lerp = (a: number, b: number, t: number) => Math.round(a + (b - a) * t);

/** Умовне форматування на даних ShopFlow: перемикайте правила і змінюйте поріг. */
export default function ConditionalFormatDemo() {
  const [rule, setRule] = useState<Rule>("greater");
  const [threshold, setThreshold] = useState(10);
  const [topN, setTopN] = useState(3);
  const [margin, setMargin] = useState(45);

  const stats = useMemo(() => {
    const col = ROWS.map((r) => r[1]);
    const min = Math.min(...col);
    const max = Math.max(...col);
    const sorted = [...col].sort((a, b) => b - a);
    return { min, max, cutoff: sorted[Math.min(topN, sorted.length) - 1] };
  }, [topN]);

  const style = (col: number, v: number, row: (typeof ROWS)[number]): React.CSSProperties => {
    if (rule === "formula") return row[3] < margin ? { background: "color-mix(in oklab, #e11d48 22%, transparent)" } : {};
    if (col !== 1) return {};
    if (rule === "greater") return v > threshold ? { background: "color-mix(in oklab, #e11d48 25%, transparent)", color: "inherit", fontWeight: 600 } : {};
    if (rule === "top") return v >= stats.cutoff ? { background: "color-mix(in oklab, #16a34a 28%, transparent)", fontWeight: 600 } : {};
    if (rule === "scale") {
      const t = (v - stats.min) / (stats.max - stats.min || 1);
      // червоний → жовтий → зелений
      const [r, g, b] = t < 0.5 ? [lerp(248, 250, t * 2), lerp(105, 204, t * 2), lerp(107, 21, t * 2)] : [lerp(250, 74, (t - 0.5) * 2), lerp(204, 222, (t - 0.5) * 2), lerp(21, 128, (t - 0.5) * 2)];
      return { background: `rgba(${r},${g},${b},0.45)` };
    }
    if (rule === "bars") {
      const pct = Math.max(4, ((v - 0) / stats.max) * 100);
      return { background: `linear-gradient(90deg, color-mix(in oklab, #3b82f6 45%, transparent) ${pct}%, transparent ${pct}%)` };
    }
    return {};
  };

  return (
    <VizFrame title="Умовне форматування" caption="Таблиця: виручка за категоріями ShopFlow, млн ₴ (2025 і 2024 роки) та валова маржа, %. Оберіть правило і подивіться, як змінюється підсвітка.">
      <div className="mb-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Правило">
        {RULES.map((r) => (
          <button key={r.id} type="button" role="tab" aria-selected={rule === r.id} onClick={() => setRule(r.id)} className={cn("rounded-lg border px-3 py-1.5 text-sm", rule === r.id ? "border-accent bg-accent/15 font-semibold" : "border-border hover:bg-surface-2")}>
            {r.label}
          </button>
        ))}
      </div>
      <p className="mb-3 text-xs text-muted">{RULES.find((r) => r.id === rule)?.hint}</p>
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,14rem)]">
        <table className="w-full border-collapse text-sm" aria-label="Таблиця з умовним форматуванням">
          <thead>
            <tr className="bg-surface-2 text-left">
              <th className="border border-border px-2 py-1">Категорія</th>
              <th className="border border-border px-2 py-1 text-right">2025, млн</th>
              <th className="border border-border px-2 py-1 text-right">2024, млн</th>
              <th className="border border-border px-2 py-1 text-right">Маржа, %</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => (
              <tr key={row[0]}>
                <td className="border border-border px-2 py-1" style={style(0, 0, row)}>
                  {row[0]}
                </td>
                {[1, 2, 3].map((c) => (
                  <td key={c} className="border border-border px-2 py-1 text-right tabular-nums" style={style(c, row[c] as number, row)}>
                    {(row[c] as number).toLocaleString("uk-UA", { minimumFractionDigits: 1 })}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="space-y-3">
          {rule === "greater" && <Slider label="Виділити значення більше" min={0} max={100} step={1} value={threshold} onChange={setThreshold} format={(v) => `${v} млн`} />}
          {rule === "top" && <Slider label="Перші N значень" min={1} max={7} step={1} value={topN} onChange={setTopN} />}
          {rule === "formula" && <Slider label="Підсвітити рядки з маржею нижче" min={20} max={65} step={1} value={margin} onChange={setMargin} format={(v) => `${v}%`} />}
          {(rule === "scale" || rule === "bars") && <p className="text-sm text-muted">Правило працює на стовпці «2025»: колір і довжина смуги залежать від значення відносно мінімуму й максимуму.</p>}
        </div>
      </div>
    </VizFrame>
  );
}

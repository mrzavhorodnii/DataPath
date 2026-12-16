"use client";

import { useMemo, useState } from "react";
import sample from "@/data/excel/pivot-sample.json";
import { cn } from "@/lib/utils";
import { VizFrame } from "./VizFrame";

const COLS = sample.columns;
const idx = (n: string) => COLS.indexOf(n);
const I = { order: idx("order_id"), month: idx("month"), platform: idx("platform"), category: idx("category"), country: idx("country"), revenue: idx("revenue") };

const PLATFORMS = ["android", "ios", "web"];
const COUNTRIES = ["Україна", "Польща", "Німеччина"];
const MONTHS = ["Січ", "Лют", "Бер", "Кві", "Тра", "Чер", "Лип", "Сер", "Вер", "Жов", "Лис", "Гру"];

const num = (v: number) => Math.round(v).toLocaleString("uk-UA");

function Slicer({ title, items, selected, onToggle }: { title: string; items: string[]; selected: Set<string>; onToggle: (v: string) => void }) {
  return (
    <div className="rounded-lg border border-border p-2">
      <p className="mb-1 text-xs font-semibold">{title}</p>
      <div className="flex flex-wrap gap-1">
        {items.map((it) => (
          <button key={it} type="button" aria-pressed={selected.has(it)} onClick={() => onToggle(it)} className={cn("rounded border px-2 py-0.5 text-xs", selected.has(it) ? "border-accent bg-accent/15 font-semibold" : "border-border text-muted hover:bg-surface-2")}>
            {it}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Міні-дашборд ShopFlow: зрізи керують картками KPI і двома діаграмами. */
export default function ExcelDashboardDemo() {
  const [platforms, setPlatforms] = useState(new Set(PLATFORMS));
  const [countries, setCountries] = useState(new Set(COUNTRIES.concat(["Інші"])));

  const toggle = (set: Set<string>, setter: (s: Set<string>) => void, v: string) => {
    const next = new Set(set);
    if (next.has(v)) next.delete(v);
    else next.add(v);
    setter(next);
  };

  const view = useMemo(() => {
    const rows = sample.rows.filter((r) => {
      const c = String(r[I.country]);
      const key = COUNTRIES.includes(c) ? c : "Інші";
      return platforms.has(String(r[I.platform])) && countries.has(key);
    });
    const byMonth = new Array(12).fill(0);
    const cats = new Map<string, number>();
    const orders = new Set<number>();
    let revenue = 0;
    for (const r of rows) {
      const v = Number(r[I.revenue]);
      revenue += v;
      byMonth[Number(String(r[I.month]).slice(5, 7)) - 1] += v;
      cats.set(String(r[I.category]), (cats.get(String(r[I.category])) ?? 0) + v);
      orders.add(Number(r[I.order]));
    }
    const topCats = [...cats.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    return { revenue, orders: orders.size, byMonth, topCats, positions: rows.length };
  }, [platforms, countries]);

  const maxM = Math.max(...view.byMonth, 1);
  const maxC = Math.max(...view.topCats.map((c) => c[1]), 1);
  const avg = view.orders ? view.revenue / view.orders : 0;
  const share = view.revenue && view.topCats[0] ? view.topCats[0][1] / view.revenue : 0;

  const kpi = [
    { label: "Виручка, ₴", value: num(view.revenue) },
    { label: "Замовлень", value: num(view.orders) },
    { label: "Середній чек, ₴", value: num(avg) },
    { label: view.topCats[0] ? `Частка: ${view.topCats[0][0]}` : "Частка топ-категорії", value: `${(share * 100).toLocaleString("uk-UA", { maximumFractionDigits: 1 })}%` },
  ];

  return (
    <VizFrame title="Дашборд ShopFlow на зведених таблицях" caption="Зрізи керують картками й діаграмами на одному джерелі даних.">
      <div className="grid gap-2 sm:grid-cols-2">
        <Slicer title="Платформа" items={PLATFORMS} selected={platforms} onToggle={(v) => toggle(platforms, setPlatforms, v)} />
        <Slicer title="Країна" items={COUNTRIES.concat(["Інші"])} selected={countries} onToggle={(v) => toggle(countries, setCountries, v)} />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4">
        {kpi.map((k) => (
          <div key={k.label} className="rounded-lg border border-border bg-surface-2 p-3">
            <p className="text-xs text-muted">{k.label}</p>
            <p className="mt-0.5 text-xl font-semibold tabular-nums">{k.value}</p>
          </div>
        ))}
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <div className="rounded-lg border border-border p-3">
          <p className="mb-2 text-xs font-semibold">Виручка за місяцями</p>
          <div className="flex h-28 items-end gap-0.5" role="img" aria-label="Виручка за місяцями">
            {view.byMonth.map((v, i) => (
              <div key={i} className="h-full min-w-0 flex-1 rounded-t bg-accent/60" style={{ height: `${Math.max(1, (v / maxM) * 100)}%` }} title={`${MONTHS[i]}: ${num(v)} ₴`} />
            ))}
          </div>
          <div className="mt-1 flex gap-0.5" aria-hidden="true">
            {MONTHS.map((m) => (
              <span key={m} className="min-w-0 flex-1 text-center text-[9px] text-muted">
                {m}
              </span>
            ))}
          </div>
        </div>
        <div className="rounded-lg border border-border p-3">
          <p className="mb-2 text-xs font-semibold">Топ-5 категорій</p>
          <div className="space-y-1.5">
            {view.topCats.length === 0 && <p className="text-xs text-muted">Немає даних: увімкніть хоча б одну платформу й країну.</p>}
            {view.topCats.map(([name, v]) => (
              <div key={name} className="text-xs">
                <div className="flex justify-between"><span>{name}</span><span className="tabular-nums text-muted">{num(v)}</span></div>
                <div className="h-2 rounded bg-surface-2"><div className="h-2 rounded bg-accent/60" style={{ width: `${(v / maxC) * 100}%` }} /></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </VizFrame>
  );
}

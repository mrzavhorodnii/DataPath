"use client";

import { useMemo, useState, type DragEvent } from "react";
import { RotateCcw } from "lucide-react";
import sample from "@/data/excel/pivot-sample.json";
import { AGG_LABELS, computePivot, type Agg, type PivotConfig, type PivotTable, type ShowAs } from "@/lib/excel/pivot";
import { cn } from "@/lib/utils";
import { VizFrame, btn } from "./VizFrame";

type Zone = "filters" | "cols" | "rows" | "value";

const FIELD_LABELS: Record<string, string> = {
  order_id: "Замовлення",
  date: "Дата",
  month: "Місяць",
  platform: "Платформа",
  category: "Категорія",
  payment_method: "Спосіб оплати",
  country: "Країна",
  quantity: "Кількість",
  revenue: "Виручка",
};
const DIMENSIONS = ["month", "platform", "category", "payment_method", "country"];
const MEASURES = ["revenue", "quantity", "order_id"];
const TABLE: PivotTable = { columns: sample.columns, rows: sample.rows as (string | number)[][] };

const ZONES: { id: Zone; title: string; hint: string }[] = [
  { id: "filters", title: "Фільтри", hint: "відбір записів" },
  { id: "cols", title: "Стовпці", hint: "одне поле" },
  { id: "rows", title: "Рядки", hint: "до двох полів" },
  { id: "value", title: "Значення", hint: "що рахуємо" },
];

const START: PivotConfig = { rows: ["platform"], cols: [], value: "revenue", agg: "sum", filters: {}, showAs: "value" };

const fmt = (v: number | null, showAs: ShowAs, agg: Agg) => {
  if (v === null) return "";
  if (showAs !== "value") return `${(v * 100).toLocaleString("uk-UA", { maximumFractionDigits: 1 })}%`;
  return v.toLocaleString("uk-UA", { maximumFractionDigits: agg === "average" ? 1 : 0 });
};

/** Зведена таблиця на реальній вибірці ShopFlow (1 200 позицій замовлень 2025 року): перетягуйте поля в області. */
export default function PivotTableBuilder() {
  const [cfg, setCfg] = useState<PivotConfig>(START);
  const [picked, setPicked] = useState<string | null>(null);
  const [filterField, setFilterField] = useState<string | null>(null);

  const result = useMemo(() => computePivot(TABLE, cfg), [cfg]);
  const distinct = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const f of DIMENSIONS) {
      const i = TABLE.columns.indexOf(f);
      map[f] = [...new Set(TABLE.rows.map((r) => String(r[i])))].sort((a, b) => a.localeCompare(b, "uk", { numeric: true }));
    }
    return map;
  }, []);

  const place = (field: string, zone: Zone) => {
    setCfg((c) => {
      const remove = (list: string[]) => list.filter((f) => f !== field);
      const next: PivotConfig = { ...c, rows: remove(c.rows), cols: remove(c.cols), filters: { ...c.filters } };
      delete next.filters[field];
      const isMeasure = MEASURES.includes(field);
      if (zone === "value") {
        if (!isMeasure) return c; // значення рахуємо лише за числами
        next.value = field;
        if (field === "order_id" && (next.agg === "sum" || next.agg === "average")) next.agg = "distinct";
        return next;
      }
      if (isMeasure) return c;
      if (zone === "rows") next.rows = [...next.rows, field].slice(-2);
      if (zone === "cols") next.cols = [field];
      if (zone === "filters") {
        next.filters[field] = [];
        setFilterField(field);
      }
      return next;
    });
    setPicked(null);
  };
  const drop = (zone: Zone) => (e: DragEvent) => {
    e.preventDefault();
    const field = e.dataTransfer.getData("text/plain");
    if (field) place(field, zone);
  };
  const unplace = (field: string, zone: Zone) =>
    setCfg((c) => {
      if (zone === "value") return c;
      const next = { ...c, rows: c.rows.filter((f) => f !== field), cols: c.cols.filter((f) => f !== field), filters: { ...c.filters } };
      delete next.filters[field];
      return next;
    });

  const inZone = (zone: Zone): string[] => (zone === "rows" ? cfg.rows : zone === "cols" ? cfg.cols : zone === "value" ? [cfg.value] : Object.keys(cfg.filters));
  const chip = (field: string, zone?: Zone) => (
    <span
      key={field}
      draggable
      onDragStart={(e) => e.dataTransfer.setData("text/plain", field)}
      className={cn("inline-flex cursor-grab items-center gap-1 rounded-md border px-2 py-1 text-xs active:cursor-grabbing", picked === field ? "border-accent bg-accent/15" : "border-border bg-surface")}
    >
      {zone ? (
        <>
          {FIELD_LABELS[field]}
          {zone !== "value" && (
            <button type="button" aria-label={`Прибрати поле «${FIELD_LABELS[field]}»`} onClick={() => unplace(field, zone)} className="text-muted hover:text-fg">
              ×
            </button>
          )}
        </>
      ) : (
        <button type="button" onClick={() => setPicked(picked === field ? null : field)} aria-pressed={picked === field}>
          {FIELD_LABELS[field]}
        </button>
      )}
    </span>
  );

  const valueTitle = `${AGG_LABELS[cfg.agg]} по полю «${FIELD_LABELS[cfg.value]}»`;
  const colHeaders = cfg.cols.length ? result.colKeys : [];

  return (
    <VizFrame title="Конструктор зведеної таблиці" caption="Перетягніть поля зі списку в області (або оберіть поле і натисніть на область). Таблиця перераховується одразу.">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
        <div>
          <p className="mb-1.5 text-xs font-semibold text-muted">Поля даних</p>
          <div className="flex flex-wrap gap-1.5">{[...DIMENSIONS, ...MEASURES].map((f) => chip(f))}</div>
          <p className="mt-3 text-xs text-muted">У вибірці {TABLE.rows.length.toLocaleString("uk-UA")} рядків (замовлення 2025 року). Числові поля йдуть у «Значення», решта — у рядки, стовпці та фільтри.</p>
          <button type="button" className={cn(btn, "mt-3")} onClick={() => { setCfg(START); setFilterField(null); setPicked(null); }}>
            <RotateCcw className="size-4" aria-hidden="true" /> Скинути
          </button>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {ZONES.map((z) => (
            <div key={z.id} onDragOver={(e) => e.preventDefault()} onDrop={drop(z.id)} className="min-h-[5.5rem] rounded-lg border border-dashed border-border-strong bg-surface-2 p-2">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <p className="text-xs font-semibold">
                  {z.title} <span className="font-normal text-muted">— {z.hint}</span>
                </p>
                {picked && (
                  <button type="button" onClick={() => place(picked, z.id)} className="rounded border border-accent px-1.5 text-xs text-accent">
                    сюди
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">{inZone(z.id).map((f) => chip(f, z.id))}</div>
              {z.id === "value" && (
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  <label>
                    <span className="sr-only">Функція</span>
                    <select value={cfg.agg} onChange={(e) => setCfg((c) => ({ ...c, agg: e.target.value as Agg }))} className="rounded border border-border bg-bg px-1.5 py-1">
                      {(Object.keys(AGG_LABELS) as Agg[]).map((a) => (
                        <option key={a} value={a}>
                          {AGG_LABELS[a]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span className="sr-only">Показувати значення як</span>
                    <select value={cfg.showAs} onChange={(e) => setCfg((c) => ({ ...c, showAs: e.target.value as ShowAs }))} className="rounded border border-border bg-bg px-1.5 py-1">
                      <option value="value">Як є</option>
                      <option value="pct-total">% від загального підсумку</option>
                      <option value="pct-row">% від підсумку по рядку</option>
                      <option value="pct-col">% від підсумку по стовпцю</option>
                    </select>
                  </label>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {Object.keys(cfg.filters).length > 0 && (
        <div className="mt-3 rounded-lg border border-border p-2">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Поле фільтра">
            {Object.keys(cfg.filters).map((f) => (
              <button key={f} type="button" role="tab" aria-selected={filterField === f} onClick={() => setFilterField(f)} className={cn("rounded-md border px-2 py-0.5 text-xs", filterField === f ? "border-accent bg-accent/15" : "border-border")}>
                {FIELD_LABELS[f]}
                {cfg.filters[f].length ? ` (${cfg.filters[f].length})` : " (усі)"}
              </button>
            ))}
          </div>
          {filterField && cfg.filters[filterField] && (
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">
              {distinct[filterField].slice(0, 24).map((v) => (
                <label key={v} className="inline-flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={cfg.filters[filterField].includes(v)}
                    onChange={(e) =>
                      setCfg((c) => ({ ...c, filters: { ...c.filters, [filterField]: e.target.checked ? [...c.filters[filterField], v] : c.filters[filterField].filter((x) => x !== v) } }))
                    }
                  />
                  {v}
                </label>
              ))}
              <span className="text-muted">Нічого не позначено — фільтр вимкнено.</span>
            </div>
          )}
        </div>
      )}

      <div className="mt-4 overflow-x-auto">
        <p className="mb-1 text-xs text-muted">
          {valueTitle}
          {cfg.showAs !== "value" ? ", у відсотках" : ""} · записів у розрахунку: {result.records.toLocaleString("uk-UA")}
        </p>
        <table className="w-full border-collapse text-sm" aria-label="Зведена таблиця">
          <thead>
            <tr className="bg-surface-2">
              <th className="border border-border px-2 py-1 text-left">{cfg.rows.length ? cfg.rows.map((f) => FIELD_LABELS[f]).join(" / ") : "Усі дані"}</th>
              {colHeaders.map((c) => (
                <th key={c} className="border border-border px-2 py-1 text-right">
                  {c}
                </th>
              ))}
              <th className="border border-border px-2 py-1 text-right">Загальний підсумок</th>
            </tr>
          </thead>
          <tbody>
            {result.rows.map((r, i) => (
              <tr key={i} className={cn(r.subtotal && "bg-surface-2 font-semibold")}>
                <td className="border border-border px-2 py-1">
                  {r.labels[0] ? r.labels[0] : <span className="pl-4">{r.labels[1]}</span>}
                </td>
                {r.cells.map((v, k) => (
                  <td key={k} className="border border-border px-2 py-1 text-right tabular-nums">
                    {fmt(v, cfg.showAs, cfg.agg)}
                  </td>
                ))}
                <td className="border border-border px-2 py-1 text-right font-semibold tabular-nums">{fmt(r.total, cfg.showAs, cfg.agg)}</td>
              </tr>
            ))}
            {cfg.rows.length > 0 && (
              <tr className="bg-surface-2 font-semibold">
                <td className="border border-border px-2 py-1">Загальний підсумок</td>
                {result.colTotals.map((v, k) => (
                  <td key={k} className="border border-border px-2 py-1 text-right tabular-nums">
                    {fmt(v, cfg.showAs, cfg.agg)}
                  </td>
                ))}
                <td className="border border-border px-2 py-1 text-right tabular-nums">{fmt(result.grandTotal, cfg.showAs, cfg.agg)}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </VizFrame>
  );
}

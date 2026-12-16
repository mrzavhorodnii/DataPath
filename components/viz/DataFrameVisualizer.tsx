"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, FastForward, RotateCcw } from "lucide-react";
import {
  AGGS,
  CUSTOMERS,
  CUSTOMERS_DUP,
  HOWS,
  LONG_BY_MONTH,
  LONG_SALES,
  ORDERS,
  SALES_Q1,
  SALES_Q2,
  SALES_RIGHT,
  WIDE_SALES,
  concatFrames,
  groupFrame,
  meltFrame,
  mergeFrames,
  pivotFrame,
  stackFrame,
  unstackFrame,
  type AggName,
  type Cell,
  type Frame,
  type How,
  type OpResult,
} from "@/lib/viz/frame";
import { cn } from "@/lib/utils";
import { VizFrame, btn, btnPrimary } from "./VizFrame";

export type FrameMode = "merge" | "concat" | "groupby" | "pivot" | "melt" | "stack";

const MODES: { id: FrameMode; label: string }[] = [
  { id: "merge", label: "merge" },
  { id: "concat", label: "concat" },
  { id: "groupby", label: "groupby" },
  { id: "pivot", label: "pivot_table" },
  { id: "melt", label: "melt" },
  { id: "stack", label: "stack / unstack" },
];

const fmt = (v: Cell): string => (v === null ? "NaN" : typeof v === "number" ? v.toLocaleString("uk-UA", { maximumFractionDigits: 2 }) : v);

interface Setup {
  a: { title: string; frame: Frame };
  b?: { title: string; frame: Frame };
  result: OpResult;
  code: string;
  note: string;
}

function Grid({ title, frame, rows, marked, tone }: { title: string; frame: Frame; rows?: number; marked?: Set<number>; tone: "a" | "b" }) {
  const ring = tone === "a" ? "bg-sky-500/20 ring-1 ring-sky-500/60" : "bg-amber-500/20 ring-1 ring-amber-500/60";
  return (
    <div className="min-w-0">
      <p className="mb-1.5 text-xs font-semibold text-muted">{title}</p>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full border-collapse font-mono text-xs">
          <thead>
            <tr className="bg-surface-2 text-left">
              <th className="px-2 py-1.5 font-medium text-muted">#</th>
              {frame.columns.map((c) => (
                <th key={c} className="px-2 py-1.5 font-semibold">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {frame.rows.slice(0, rows ?? frame.rows.length).map((r, i) => (
              <tr key={i} className={cn("border-t border-border transition-colors", marked?.has(i) && ring)}>
                <td className="px-2 py-1 text-muted">{i}</td>
                {r.map((v, k) => (
                  <td key={k} className={cn("px-2 py-1", v === null && "text-muted italic")}>
                    {fmt(v)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function DataFrameVisualizer({ initial = "merge" }: { initial?: FrameMode }) {
  const [mode, setMode] = useState<FrameMode>(initial);
  const [how, setHow] = useState<How>("inner");
  const [dups, setDups] = useState(false);
  const [axis, setAxis] = useState<0 | 1>(0);
  const [agg, setAgg] = useState<AggName>("sum");
  const [reverse, setReverse] = useState(false); // stack ↔ unstack
  const [step, setStep] = useState(0);

  const setup: Setup = useMemo(() => {
    switch (mode) {
      case "merge": {
        const customers = dups ? CUSTOMERS_DUP : CUSTOMERS;
        return {
          a: { title: "left — замовлення", frame: ORDERS },
          b: { title: "right — клієнти", frame: customers },
          result: mergeFrames(ORDERS, customers, "customer_id", how),
          code: `orders.merge(customers, on='customer_id', how='${how}', indicator=True)`,
          note: dups ? "У клієнта customer_id 2 є два записи праворуч: кожне його замовлення зліва збіглося з обома, тому рядків стало більше («вибух» рядків)." : "Рядки зіставляються за значенням customer_id; стовпець _merge показує, звідки взявся кожен рядок.",
        };
      }
      case "concat": {
        const b = axis === 0 ? SALES_Q2 : SALES_RIGHT;
        return {
          a: { title: "a", frame: SALES_Q1 },
          b: { title: "b", frame: b },
          result: concatFrames(SALES_Q1, b, axis),
          code: axis === 0 ? "pd.concat([a, b], axis=0, ignore_index=True)" : "pd.concat([a, b], axis=1)",
          note: axis === 0 ? "Рядки b додаються знизу, стовпці об’єднуються за іменами; чого немає — NaN." : "Таблиці склеюються поруч за індексом рядків; відсутні значення — NaN.",
        };
      }
      case "groupby":
        return {
          a: { title: "df", frame: LONG_SALES },
          result: groupFrame(LONG_SALES, "region", "revenue", agg),
          code: `df.groupby('region', as_index=False)['revenue'].agg('${agg}')`,
          note: "Split → apply → combine: рядки діляться за ключем, всередині кожної групи рахується агрегат, результати збираються в таблицю. Ключі відсортовані.",
        };
      case "pivot":
        return {
          a: { title: "df (довгий формат)", frame: LONG_SALES },
          result: pivotFrame(LONG_SALES, "region", "channel", "revenue", agg),
          code: `df.pivot_table(index='region', columns='channel', values='revenue', aggfunc='${agg}').reset_index()`,
          note: "Значення стовпця channel стають стовпцями. Для пари без даних виходить NaN, а повтори (Південь + ads) згортаються агрегатом.",
        };
      case "melt":
        return {
          a: { title: "wide (широкий формат)", frame: WIDE_SALES },
          result: meltFrame(WIDE_SALES, "region"),
          code: "wide.melt(id_vars=['region'])",
          note: "Стовпці місяців «плавляться» у пари variable/value: із широкої таблиці виходить довга.",
        };
      case "stack":
        return reverse
          ? {
              a: { title: "long (довгий формат)", frame: LONG_BY_MONTH },
              result: unstackFrame(LONG_BY_MONTH, "region"),
              code: "long.set_index(['region', 'month'])['value'].unstack().reset_index()",
              note: "unstack() піднімає один із рівнів індексу в стовпці: обернена операція до stack().",
            }
          : {
              a: { title: "wide (широкий формат)", frame: WIDE_SALES },
              result: stackFrame(WIDE_SALES, "region"),
              code: "wide.set_index('region').stack().rename('value').rename_axis(['region', 'month']).reset_index()",
              note: "stack() «перевертає» стовпці в рівень індексу: по рядку на пару (регіон, місяць). Пропуски за замовчуванням відкидаються.",
            };
    }
  }, [mode, how, dups, axis, agg, reverse]);

  const total = setup.result.rows.length;
  const shown = Math.min(step, total);
  const current = shown > 0 ? setup.result.origins[shown - 1] : null;
  const markA = new Set(current?.a ?? []);
  const markB = new Set(current?.b ?? []);
  const resultFrame: Frame = { columns: setup.result.columns, rows: setup.result.rows };
  const visible = resultFrame;

  const choose = <T extends string>(options: readonly T[], value: T, onChange: (v: T) => void, label: string) => (
    <label className="inline-flex items-center gap-2 text-sm">
      <span className="text-muted">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as T)} className="rounded-lg border border-border bg-surface px-2 py-1 font-mono text-sm">
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );

  const reset = () => setStep(0);

  return (
    <VizFrame title="DataFrame: як працюють merge, concat, groupby, pivot і melt" caption="Гортайте кроки: кожен новий рядок результату підсвічує, з яких рядків вихідних таблиць його отримано.">
      <div className="mb-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Операція">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            role="tab"
            aria-selected={mode === m.id}
            onClick={() => {
              setMode(m.id);
              reset();
            }}
            className={cn("rounded-lg border px-3 py-1.5 font-mono text-sm", mode === m.id ? "border-accent bg-accent/15 font-semibold" : "border-border hover:bg-surface-2")}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2">
        {mode === "merge" && (
          <>
            {choose(HOWS, how, (v) => { setHow(v); reset(); }, "how")}
            <label className="inline-flex items-center gap-2 text-sm">
              <input type="checkbox" checked={dups} onChange={(e) => { setDups(e.target.checked); reset(); }} className="size-4 accent-accent" />
              дублі в ключі справа
            </label>
          </>
        )}
        {mode === "concat" && choose(["0", "1"] as const, String(axis) as "0" | "1", (v) => { setAxis(Number(v) as 0 | 1); reset(); }, "axis")}
        {(mode === "groupby" || mode === "pivot") && choose(AGGS, agg, (v) => { setAgg(v); reset(); }, "агрегат")}
        {mode === "stack" && (
          <button type="button" className={btn} onClick={() => { setReverse((r) => !r); reset(); }}>
            Напрямок: {reverse ? "unstack → у стовпці" : "stack → у рядки"}
          </button>
        )}
      </div>

      <pre className="mb-4 overflow-x-auto rounded-lg border border-border bg-surface-2 p-3 font-mono text-xs leading-relaxed">{setup.code}</pre>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="space-y-4">
          <Grid title={setup.a.title} frame={setup.a.frame} marked={markA} tone="a" />
          {setup.b && <Grid title={setup.b.title} frame={setup.b.frame} marked={markB} tone="b" />}
        </div>
        <div>
          <p className="mb-1.5 text-xs font-semibold text-muted">
            Результат · {shown} з {total} рядків
          </p>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full border-collapse font-mono text-xs">
              <thead>
                <tr className="bg-surface-2 text-left">
                  <th className="px-2 py-1.5 font-medium text-muted">#</th>
                  {visible.columns.map((c) => (
                    <th key={c} className="px-2 py-1.5 font-semibold">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <AnimatePresence initial={false}>
                  {visible.rows.slice(0, shown).map((r, i) => (
                    <motion.tr
                      key={`${mode}-${i}`}
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={cn("border-t border-border", i === shown - 1 && "bg-accent/15")}
                    >
                      <td className="px-2 py-1 text-muted">{i}</td>
                      {r.map((v, k) => (
                        <td key={k} className={cn("px-2 py-1", v === null && "text-muted italic")}>
                          {fmt(v)}
                        </td>
                      ))}
                    </motion.tr>
                  ))}
                </AnimatePresence>
                {shown === 0 && (
                  <tr>
                    <td colSpan={visible.columns.length + 1} className="px-2 py-4 text-center text-muted">
                      Натисніть «Крок», щоб побудувати результат
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" className={btn} onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={shown === 0} aria-label="Крок назад">
          <ChevronLeft className="size-4" aria-hidden="true" />
        </button>
        <button type="button" className={btnPrimary} onClick={() => setStep((s) => Math.min(total, s + 1))} disabled={shown >= total}>
          Крок
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
        <button type="button" className={btn} onClick={() => setStep(total)} disabled={shown >= total}>
          <FastForward className="size-4" aria-hidden="true" />
          Показати все
        </button>
        <button type="button" className={btn} onClick={reset} disabled={shown === 0}>
          <RotateCcw className="size-4" aria-hidden="true" />
          Спочатку
        </button>
      </div>
      <p className="mt-3 text-sm text-muted">{setup.note}</p>
    </VizFrame>
  );
}

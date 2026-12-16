"use client";

import { useMemo, useState } from "react";
import { LayoutGroup, motion } from "framer-motion";
import { TOY_ORDERS_WITH_TOTAL, formatCell, type Row } from "@/lib/viz/toy";
import { cn } from "@/lib/utils";
import { VizFrame, btn, btnPrimary } from "./VizFrame";

type GroupCol = "platform" | "status" | "promo_code" | "user_id";
type Agg = "COUNT(*)" | "COUNT(promo_code)" | "SUM(total)" | "AVG(total)" | "MIN(total)" | "MAX(total)";

const GROUP_COLS: GroupCol[] = ["platform", "status", "promo_code", "user_id"];
const AGGS: Agg[] = ["COUNT(*)", "COUNT(promo_code)", "SUM(total)", "AVG(total)", "MIN(total)", "MAX(total)"];

const PALETTE = [
  "border-sky-500/60 bg-sky-500/15",
  "border-emerald-500/60 bg-emerald-500/15",
  "border-amber-500/60 bg-amber-500/15",
  "border-violet-500/60 bg-violet-500/15",
  "border-rose-500/60 bg-rose-500/15",
  "border-teal-500/60 bg-teal-500/15",
];

function aggregate(agg: Agg, rows: Row[]): number {
  const totals = rows.map((r) => r.total as number);
  switch (agg) {
    case "COUNT(*)":
      return rows.length;
    case "COUNT(promo_code)":
      return rows.filter((r) => r.promo_code !== null).length;
    case "SUM(total)":
      return totals.reduce((a, b) => a + b, 0);
    case "AVG(total)":
      return Math.round((totals.reduce((a, b) => a + b, 0) / totals.length) * 100) / 100;
    case "MIN(total)":
      return Math.min(...totals);
    case "MAX(total)":
      return Math.max(...totals);
  }
}

const fmt = (n: number) => n.toLocaleString("uk-UA", { maximumFractionDigits: 2 });

const STEPS = ["Вихідні рядки", "Рядки розкладено за групами", "Кожну групу згорнуто в один рядок"] as const;

export default function GroupByAnimator() {
  const [col, setCol] = useState<GroupCol>("platform");
  const [agg, setAgg] = useState<Agg>("SUM(total)");
  const [step, setStep] = useState(0);

  const rows = TOY_ORDERS_WITH_TOTAL.rows;
  const groups = useMemo(() => {
    const map = new Map<string, Row[]>();
    for (const r of rows) {
      const key = r[col] === null ? "NULL" : String(r[col]);
      map.set(key, [...(map.get(key) ?? []), r]);
    }
    return [...map.entries()].map(([key, members], i) => ({ key, members, color: PALETTE[i % PALETTE.length], value: aggregate(agg, members) }));
  }, [col, agg, rows]);

  const colorOf = (r: Row) => groups.find((g) => g.members.includes(r))!.color;
  const sql = `SELECT ${col}, ${agg} AS value\nFROM orders\nGROUP BY ${col};`;

  const chip = (r: Row, animated = true) => (
    <motion.div
      key={r.id as number}
      layout={animated}
      layoutId={`chip-${r.id}`}
      transition={{ type: "spring", stiffness: 320, damping: 30 }}
      className={cn("rounded-md border px-2 py-1 font-mono text-[0.7rem] leading-tight", colorOf(r))}
    >
      <div className="font-semibold">№{r.id}</div>
      <div className="text-muted">
        {formatCell(r[col])} · {fmt(r.total as number)}
      </div>
    </motion.div>
  );

  return (
    <VizFrame title="GROUP BY: як рядки перетворюються на групи" caption="Кожна картка — замовлення (id, значення ключа групування, сума замовлення). Змінюйте стовпець і агрегат та гортайте кроки.">
      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
        <label className="flex items-center gap-2">
          GROUP BY
          <select
            value={col}
            onChange={(e) => {
              setCol(e.target.value as GroupCol);
              setStep(0);
            }}
            className="rounded-md border border-border bg-surface px-2 py-1 font-mono"
          >
            {GROUP_COLS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2">
          Агрегат
          <select value={agg} onChange={(e) => setAgg(e.target.value as Agg)} className="rounded-md border border-border bg-surface px-2 py-1 font-mono">
            {AGGS.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
      </div>

      <pre className="mb-4 overflow-x-auto rounded-lg border border-border bg-surface-2 p-3 font-mono text-xs leading-relaxed">{sql}</pre>

      <LayoutGroup>
        <div className="min-h-[10rem]">
          {step === 0 && (
            <div className="flex flex-wrap gap-2" aria-label="Вихідні рядки">
              {rows.map((r) => chip(r))}
            </div>
          )}
          {step === 1 && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {groups.map((g) => (
                <div key={g.key} className="rounded-lg border border-dashed border-border-strong p-2">
                  <p className="mb-2 font-mono text-xs font-semibold">
                    {col} = {g.key} <span className="font-normal text-muted">· {g.members.length} рядк.</span>
                  </p>
                  <div className="flex flex-wrap gap-2">{g.members.map((r) => chip(r))}</div>
                </div>
              ))}
            </div>
          )}
          {step === 2 && (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full border-collapse font-mono text-xs">
                <thead className="bg-surface-2">
                  <tr>
                    <th className="px-3 py-1.5 text-left">{col}</th>
                    <th className="px-3 py-1.5 text-left">{agg}</th>
                    <th className="px-3 py-1.5 text-left font-sans font-normal text-muted">з яких рядків</th>
                  </tr>
                </thead>
                <tbody>
                  {groups.map((g) => (
                    <motion.tr key={g.key} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="border-t border-border">
                      <td className="px-3 py-1.5">
                        <span className={cn("rounded border px-1.5 py-0.5", g.color)}>{g.key}</span>
                      </td>
                      <td className="px-3 py-1.5 font-semibold">{fmt(g.value)}</td>
                      <td className="px-3 py-1.5 font-sans text-muted">№ {g.members.map((m) => m.id).join(", ")}</td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </LayoutGroup>

      <p className="mt-3 rounded-lg bg-surface-2 px-3 py-2 text-sm leading-relaxed" aria-live="polite">
        <strong>{STEPS[step]}.</strong>{" "}
        {step === 0 && `У таблиці ${rows.length} рядків. GROUP BY ${col} зараз збере їх за значенням цього стовпця.`}
        {step === 1 && `Вийшло груп: ${groups.length}. ${col === "promo_code" ? "Зверніть увагу: усі NULL потрапили в одну групу — для GROUP BY порожні значення вважаються однаковими, хоча в порівнянні NULL = NULL не дорівнює TRUE." : "Рядки всередині групи більше не існують окремо: далі з ними працюють лише агрегатні функції."}`}
        {step === 2 && `Із ${rows.length} рядків лишилося ${groups.length}: по одному на групу. ${agg === "COUNT(promo_code)" ? "COUNT(promo_code) не рахує NULL, тому в групі без промокоду він дасть 0, а COUNT(*) — кількість рядків." : agg === "COUNT(*)" ? "COUNT(*) рахує всі рядки групи, зокрема з NULL." : "Агрегат обчислено за сумою замовлення кожної групи."}`}
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={btn} onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>
          Назад
        </button>
        <button type="button" className={btnPrimary} onClick={() => setStep((s) => Math.min(2, s + 1))} disabled={step === 2}>
          Далі
        </button>
        <button type="button" className={btn} onClick={() => setStep(0)} disabled={step === 0}>
          Спочатку
        </button>
      </div>
    </VizFrame>
  );
}

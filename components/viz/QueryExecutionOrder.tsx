"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { TOY_ORDERS, TOY_USERS, formatCell, type Cell } from "@/lib/viz/toy";
import { cn } from "@/lib/utils";
import { VizFrame, btn, btnPrimary } from "./VizFrame";

interface StageTable {
  columns: string[];
  rows: { cells: Cell[]; removed?: boolean }[];
}

interface Stage {
  key: string;
  title: string;
  /** Рядки SQL, які підсвічуються на цьому кроці. */
  lines: number[];
  text: string;
  skipped?: boolean;
  table: StageTable;
}

const SQL_LINES = [
  "SELECT u.country, count(*) AS orders_cnt",
  "FROM orders o",
  "JOIN users u ON u.id = o.user_id",
  "WHERE o.status = 'completed'",
  "GROUP BY u.country",
  "HAVING count(*) >= {having}",
  "ORDER BY orders_cnt {dir}",
  "LIMIT {limit};",
];

function buildStages(having: number, dir: "DESC" | "ASC", limit: number | null): Stage[] {
  const users = new Map(TOY_USERS.rows.map((u) => [u.id as number, u]));
  const joined = TOY_ORDERS.rows.map((o) => ({ id: o.id as number, status: o.status as string, country: users.get(o.user_id as number)!.country as string }));

  const afterWhere = joined.filter((r) => r.status === "completed");
  const groups = new Map<string, number[]>();
  for (const r of afterWhere) groups.set(r.country, [...(groups.get(r.country) ?? []), r.id]);
  // Порядок груп навмисно «як вийшло»: до ORDER BY він не гарантований.
  const groupList = [...groups.entries()].reverse().map(([country, ids]) => ({ country, ids }));
  const keptGroups = groupList.filter((g) => g.ids.length >= having);
  const selected = keptGroups.map((g) => ({ country: g.country, cnt: g.ids.length }));
  const sorted = [...selected].sort((a, b) => (dir === "DESC" ? b.cnt - a.cnt : a.cnt - b.cnt));
  const limited = limit === null ? sorted : sorted.slice(0, limit);

  return [
    {
      key: "FROM",
      title: "1. FROM — беремо таблицю",
      lines: [1],
      text: "Виконання починається з джерела даних. Поки що в запиті одна таблиця orders: 8 рядків.",
      table: { columns: ["o.id", "o.user_id", "o.status"], rows: TOY_ORDERS.rows.map((o) => ({ cells: [o.id, o.user_id, o.status] })) },
    },
    {
      key: "JOIN",
      title: "2. JOIN — приєднуємо users",
      lines: [2],
      text: "До кожного замовлення підбирається користувач за умовою ON. Тепер у рядка є країна. Рядків стільки ж: у кожного замовлення рівно один користувач.",
      table: { columns: ["o.id", "o.status", "u.country"], rows: joined.map((r) => ({ cells: [r.id, r.status, r.country] })) },
    },
    {
      key: "WHERE",
      title: "3. WHERE — відкидаємо рядки",
      lines: [3],
      text: `WHERE працює з рядками до групування: залишаються лише виконані замовлення (${afterWhere.length} з ${joined.length}). Тому в WHERE не можна використовувати count(*) — його ще немає.`,
      table: { columns: ["o.id", "o.status", "u.country"], rows: joined.map((r) => ({ cells: [r.id, r.status, r.country], removed: r.status !== "completed" })) },
    },
    {
      key: "GROUP BY",
      title: "4. GROUP BY — збираємо групи",
      lines: [4],
      text: `Рядки, що залишилися, розкладаються по групах: одна група на кожну країну (груп: ${groupList.length}). Порядок груп поки не визначено.`,
      table: { columns: ["u.country", "рядків у групі", "id замовлень"], rows: groupList.map((g) => ({ cells: [g.country, g.ids.length, g.ids.join(", ")] })) },
    },
    {
      key: "HAVING",
      title: "5. HAVING — відкидаємо групи",
      lines: [5],
      text: `HAVING працює з групами і вже бачить агрегати. Умова count(*) >= ${having} залишає груп: ${keptGroups.length} з ${groupList.length}. Змініть поріг вище і подивіться, що зміниться.`,
      table: { columns: ["u.country", "count(*)"], rows: groupList.map((g) => ({ cells: [g.country, g.ids.length], removed: g.ids.length < having })) },
    },
    {
      key: "SELECT",
      title: "6. SELECT — обчислюємо вирази",
      lines: [0],
      text: "Тільки тепер обчислюються стовпці із SELECT і присвоюються псевдоніми. Саме тому псевдонім orders_cnt не можна використовувати в WHERE або HAVING: на тих кроках його ще не існує.",
      table: { columns: ["country", "orders_cnt"], rows: selected.map((r) => ({ cells: [r.country, r.cnt] })) },
    },
    {
      key: "DISTINCT",
      title: "7. DISTINCT — прибираємо дублікати",
      lines: [],
      skipped: true,
      text: "У цьому запиті немає DISTINCT, і крок пропускається. Якби він був, однакові рядки результату згорнулися б в один (після SELECT і до ORDER BY).",
      table: { columns: ["country", "orders_cnt"], rows: selected.map((r) => ({ cells: [r.country, r.cnt] })) },
    },
    {
      key: "ORDER BY",
      title: "8. ORDER BY — сортуємо",
      lines: [6],
      text: "Сортування йде після SELECT, тому тут можна використовувати псевдонім orders_cnt. Це єдиний крок, який гарантує порядок рядків.",
      table: { columns: ["country", "orders_cnt"], rows: sorted.map((r) => ({ cells: [r.country, r.cnt] })) },
    },
    {
      key: "LIMIT",
      title: "9. LIMIT — залишаємо перші рядки",
      lines: [7],
      text: limit === null ? "Без LIMIT повернуться всі рядки." : `LIMIT застосовується останнім: з ${sorted.length} рядків залишається ${limited.length}. Без ORDER BY «перші» рядки були б випадковими.`,
      table: { columns: ["country", "orders_cnt"], rows: sorted.map((r, i) => ({ cells: [r.country, r.cnt], removed: limit !== null && i >= limit })) },
    },
  ];
}

const WRITTEN_ORDER = [
  { clause: "SELECT", run: 6 },
  { clause: "FROM", run: 1 },
  { clause: "JOIN", run: 2 },
  { clause: "WHERE", run: 3 },
  { clause: "GROUP BY", run: 4 },
  { clause: "HAVING", run: 5 },
  { clause: "ORDER BY", run: 8 },
  { clause: "LIMIT", run: 9 },
];

export default function QueryExecutionOrder() {
  const [step, setStep] = useState(0);
  const [having, setHaving] = useState(1);
  const [dir, setDir] = useState<"DESC" | "ASC">("DESC");
  const [limit, setLimit] = useState<number | null>(1);

  const stages = useMemo(() => buildStages(having, dir, limit), [having, dir, limit]);
  const stage = stages[step];
  const sql = SQL_LINES.map((l) => l.replace("{having}", String(having)).replace("{dir}", dir).replace("{limit}", limit === null ? "ALL" : String(limit)));

  return (
    <VizFrame title="Логічний порядок виконання запиту" caption="Пишемо запит згори вниз, а база виконує його в іншому порядку. Гортайте кроки і стежте за таблицею праворуч.">
      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
        <label className="flex items-center gap-2">
          HAVING count(*) &gt;=
          <select value={having} onChange={(e) => setHaving(Number(e.target.value))} className="rounded-md border border-border bg-surface px-2 py-1 font-mono">
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2">
          ORDER BY
          <select value={dir} onChange={(e) => setDir(e.target.value as "DESC" | "ASC")} className="rounded-md border border-border bg-surface px-2 py-1 font-mono">
            <option>DESC</option>
            <option>ASC</option>
          </select>
        </label>
        <label className="flex items-center gap-2">
          LIMIT
          <select value={limit ?? "all"} onChange={(e) => setLimit(e.target.value === "all" ? null : Number(e.target.value))} className="rounded-md border border-border bg-surface px-2 py-1 font-mono">
            <option value="1">1</option>
            <option value="2">2</option>
            <option value="all">без ліміту</option>
          </select>
        </label>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,22rem)_1fr]">
        <div>
          <pre className="overflow-x-auto rounded-lg border border-border bg-surface-2 py-2 font-mono text-xs leading-relaxed">
            {sql.map((line, i) => (
              <div key={i} className={cn("px-3 transition-colors", stage.lines.includes(i) && "bg-accent/25 font-semibold")}>
                {line}
              </div>
            ))}
          </pre>
          <div className="mt-3">
            <p className="mb-1.5 text-xs text-muted">Порядок написання → порядок виконання</p>
            <ul className="flex flex-wrap gap-1.5">
              {WRITTEN_ORDER.map((w) => {
                const active = stage.key === w.clause || (w.clause === "SELECT" && stage.key === "SELECT");
                return (
                  <li key={w.clause} className={cn("rounded-md border px-2 py-1 font-mono text-[0.7rem]", active ? "border-accent-border bg-accent-soft text-accent" : "border-border text-muted")}>
                    {w.clause} <span className="font-semibold">→ {w.run}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        <div className="min-w-0">
          <p className="text-sm font-semibold">{stage.title}</p>
          <p className="mt-1 text-sm leading-relaxed text-muted" aria-live="polite">
            {stage.text}
          </p>
          <div className={cn("mt-3 overflow-x-auto rounded-lg border border-border", stage.skipped && "opacity-60")}>
            <table className="w-full border-collapse font-mono text-xs">
              <thead className="bg-surface-2">
                <tr>
                  {stage.table.columns.map((c) => (
                    <th key={c} className="whitespace-nowrap px-2 py-1 text-left font-semibold">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {stage.table.rows.map((r, i) => (
                  <tr key={i} className={cn("border-t border-border transition-opacity", r.removed && "bg-red-500/10 line-through opacity-50")}>
                    {r.cells.map((c, j) => (
                      <td key={j} className="whitespace-nowrap px-2 py-1">
                        {formatCell(c)}
                      </td>
                    ))}
                  </tr>
                ))}
                {stage.table.rows.length === 0 && (
                  <tr>
                    <td colSpan={stage.table.columns.length} className="px-2 py-3 text-center font-sans text-muted">
                      Рядків не лишилося
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <p className="mt-1.5 text-xs text-muted">
            {stage.table.rows.filter((r) => !r.removed).length} з {stage.table.rows.length} рядків активні
            {stage.table.rows.some((r) => r.removed) && " (закреслені відкинуто на цьому кроці)"}
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" className={btn} onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>
          <ChevronLeft className="size-4" aria-hidden="true" />
          Назад
        </button>
        <button type="button" className={btnPrimary} onClick={() => setStep((s) => Math.min(stages.length - 1, s + 1))} disabled={step === stages.length - 1}>
          Далі
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
        <ol className="ml-auto flex flex-wrap gap-1" aria-label="Кроки виконання">
          {stages.map((s, i) => (
            <li key={s.key}>
              <button
                type="button"
                onClick={() => setStep(i)}
                aria-current={i === step ? "step" : undefined}
                title={s.title}
                className={cn("rounded-md border px-2 py-1 font-mono text-[0.7rem]", i === step ? "border-accent-border bg-accent-soft font-semibold text-accent" : "border-border text-muted hover:bg-surface-2", s.skipped && "opacity-60")}
              >
                {s.key}
              </button>
            </li>
          ))}
        </ol>
      </div>
    </VizFrame>
  );
}

"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronsRight, Pause, Play, RotateCcw, StepBack, StepForward } from "lucide-react";
import { JOIN_SQL, computeJoin, type JoinType } from "@/lib/viz/join";
import { DUP_LEFT, DUP_RIGHT, TOY_ORDERS, TOY_USERS, formatCell, type Cell, type Row, type Table } from "@/lib/viz/toy";
import { cn } from "@/lib/utils";
import { VizFrame, btn, btnPrimary } from "./VizFrame";

type Scenario = "users-orders" | "duplicates";

interface Config {
  left: Table;
  right: Table;
  leftAlias: string;
  rightAlias: string;
  leftKey: string;
  rightKey: string;
  /** Стовпці, які показуємо (щоб таблиці не розростались). */
  leftCols: string[];
  rightCols: string[];
}

const SCENARIOS: Record<Scenario, Config> = {
  "users-orders": {
    left: TOY_USERS,
    right: TOY_ORDERS,
    leftAlias: "u",
    rightAlias: "o",
    leftKey: "id",
    rightKey: "user_id",
    leftCols: ["id", "country"],
    rightCols: ["id", "user_id", "status"],
  },
  duplicates: {
    left: DUP_LEFT,
    right: DUP_RIGHT,
    leftAlias: "o",
    rightAlias: "s",
    leftKey: "user_id",
    rightKey: "user_id",
    leftCols: ["id", "user_id"],
    rightCols: ["id", "user_id", "plan"],
  },
};

const TYPES: { type: JoinType; label: string; hint: string }[] = [
  { type: "INNER", label: "INNER", hint: "Лише пари" },
  { type: "LEFT", label: "LEFT", hint: "Усі зліва + пари" },
  { type: "RIGHT", label: "RIGHT", hint: "Усі справа + пари" },
  { type: "FULL", label: "FULL", hint: "Усі з обох боків" },
  { type: "CROSS", label: "CROSS", hint: "Усі комбінації" },
  { type: "ANTI", label: "LEFT … IS NULL", hint: "Зліва без пари" },
];

function Venn({ type }: { type: JoinType }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const A = { cx: 82, cy: 62, r: 50 };
  const B = { cx: 138, cy: 62, r: 50 };
  const fill = "var(--accent)";
  const soft = 0.45;
  return (
    <svg viewBox="0 0 220 124" className="h-auto w-full max-w-[15rem]" role="img" aria-label={`Діаграма Венна для ${type}`}>
      <defs>
        <clipPath id={`${id}-a`}>
          <circle {...A} />
        </clipPath>
        <clipPath id={`${id}-b`}>
          <circle {...B} />
        </clipPath>
      </defs>
      {(type === "LEFT" || type === "FULL" || type === "ANTI") && <circle {...A} fill={fill} opacity={soft} />}
      {(type === "RIGHT" || type === "FULL") && <circle {...B} fill={fill} opacity={soft} />}
      {type === "INNER" && <circle {...B} clipPath={`url(#${id}-a)`} fill={fill} opacity={soft + 0.2} />}
      {type === "ANTI" && <circle {...B} clipPath={`url(#${id}-a)`} fill="var(--surface)" />}
      {type === "CROSS" && <rect x="0" y="0" width="220" height="124" fill={fill} opacity="0.12" />}
      <circle {...A} fill="none" stroke="var(--fg)" strokeWidth="1.5" strokeDasharray={type === "CROSS" ? "4 3" : undefined} />
      <circle {...B} fill="none" stroke="var(--fg)" strokeWidth="1.5" strokeDasharray={type === "CROSS" ? "4 3" : undefined} />
      <text x="52" y="66" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--fg)">
        A
      </text>
      <text x="168" y="66" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--fg)">
        B
      </text>
      {type === "CROSS" && (
        <text x="110" y="118" textAnchor="middle" fontSize="11" fill="var(--muted)">
          кожна з кожною: A × B
        </text>
      )}
    </svg>
  );
}

function MiniTable({
  table,
  cols,
  active,
  matched,
  tone,
  label,
}: {
  table: Table;
  cols: string[];
  active: Set<number>;
  matched: Set<number>;
  tone: "left" | "right";
  label: string;
}) {
  return (
    <div className="min-w-0">
      <p className="mb-1 font-mono text-xs font-semibold">{label}</p>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full border-collapse font-mono text-xs">
          <thead className="bg-surface-2">
            <tr>
              {cols.map((c) => (
                <th key={c} className="px-2 py-1 text-left font-semibold">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, i) => (
              <tr
                key={i}
                className={cn(
                  "transition-colors",
                  active.has(i) && (tone === "left" ? "bg-accent/25" : "bg-emerald-500/25"),
                  !active.has(i) && matched.has(i) && "opacity-60",
                )}
              >
                {cols.map((c) => (
                  <td key={c} className={cn("whitespace-nowrap px-2 py-1", row[c] === null && "italic text-muted")}>
                    {formatCell(row[c])}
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

export interface JoinVisualizerProps {
  scenario?: Scenario;
  initialType?: JoinType;
  /** Сховати вибір типу JOIN (коли урок показує один конкретний). */
  lockType?: boolean;
}

export default function JoinVisualizer({ scenario = "users-orders", initialType = "INNER", lockType = false }: JoinVisualizerProps) {
  const cfg = SCENARIOS[scenario];
  const [type, setType] = useState<JoinType>(initialType);
  const [applied, setApplied] = useState(0);
  const [playing, setPlaying] = useState(false);

  const trace = useMemo(() => computeJoin(type, cfg.left, cfg.right, cfg.leftKey, cfg.rightKey), [type, cfg]);
  const total = trace.steps.length;
  const done = applied >= total;

  useEffect(() => {
    if (!playing) return;
    if (done) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setApplied((n) => n + 1), 1100);
    return () => clearTimeout(t);
  }, [playing, applied, done]);

  const choose = (t: JoinType) => {
    setType(t);
    setApplied(0);
    setPlaying(false);
  };

  const current = applied > 0 ? trace.steps[applied - 1] : null;
  const shownRows = trace.steps.slice(0, applied).flatMap((s) => s.produced);
  const matchedLeft = new Set(trace.steps.slice(0, applied).filter((s) => s.rightIndices.length > 0 && s.leftIndex !== null).map((s) => s.leftIndex as number));
  const matchedRight = new Set(trace.steps.slice(0, applied).flatMap((s) => s.rightIndices));
  const activeLeft = new Set(current && current.leftIndex !== null ? [current.leftIndex] : []);
  const activeRight = new Set(current ? current.rightIndices : []);

  const resultCols = [...cfg.leftCols.map((c) => ({ side: "l" as const, c })), ...cfg.rightCols.map((c) => ({ side: "r" as const, c }))];
  const cellOf = (row: { left: Row | null; right: Row | null }, side: "l" | "r", c: string): Cell => {
    const src = side === "l" ? row.left : row.right;
    return src ? src[c] : null;
  };

  const exploded = done && trace.result.length > Math.max(cfg.left.rows.length, cfg.right.rows.length) && type !== "CROSS";
  const onClause = `${cfg.rightAlias}.${cfg.rightKey} = ${cfg.leftAlias}.${cfg.leftKey}`;
  const sql =
    type === "CROSS"
      ? `SELECT *\nFROM ${cfg.left.name} ${cfg.leftAlias}\nCROSS JOIN ${cfg.right.name} ${cfg.rightAlias};`
      : `SELECT *\nFROM ${cfg.left.name} ${cfg.leftAlias}\n${JOIN_SQL[type]} ${cfg.right.name} ${cfg.rightAlias} ON ${onClause}${type === "ANTI" ? `\nWHERE ${cfg.rightAlias}.id IS NULL` : ""};`;

  return (
    <VizFrame
      title="Як працює JOIN"
      caption="Оберіть тип з’єднання і натискайте «Крок»: ліві рядки шукають пари справа, знайдені пари потрапляють у результат."
    >
      {!lockType && (
        <div role="radiogroup" aria-label="Тип з’єднання" className="mb-4 flex flex-wrap gap-2">
          {TYPES.map((t) => (
            <button
              key={t.type}
              type="button"
              role="radio"
              aria-checked={type === t.type}
              onClick={() => choose(t.type)}
              title={t.hint}
              className={cn(
                "rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold",
                type === t.type ? "border-accent-border bg-accent-soft text-accent" : "border-border text-muted hover:bg-surface-2 hover:text-fg",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[15rem_1fr]">
        <div>
          <Venn type={type} />
          <pre className="mt-3 overflow-x-auto rounded-lg border border-border bg-surface-2 p-3 font-mono text-[0.72rem] leading-relaxed">{sql}</pre>
        </div>
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          <MiniTable table={cfg.left} cols={cfg.leftCols} active={activeLeft} matched={matchedLeft} tone="left" label={`A: ${cfg.left.name} ${cfg.leftAlias}  (${cfg.left.rows.length})`} />
          <MiniTable table={cfg.right} cols={cfg.rightCols} active={activeRight} matched={matchedRight} tone="right" label={`B: ${cfg.right.name} ${cfg.rightAlias}  (${cfg.right.rows.length})`} />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" className={btn} onClick={() => setApplied((n) => Math.max(0, n - 1))} disabled={applied === 0} aria-label="Крок назад">
          <StepBack className="size-4" aria-hidden="true" />
        </button>
        <button type="button" className={btnPrimary} onClick={() => setApplied((n) => Math.min(total, n + 1))} disabled={done}>
          <StepForward className="size-4" aria-hidden="true" />
          Крок
        </button>
        <button type="button" className={btn} onClick={() => (done ? (setApplied(0), setPlaying(true)) : setPlaying((p) => !p))}>
          {playing ? <Pause className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
          {playing ? "Пауза" : "Грати"}
        </button>
        <button type="button" className={btn} onClick={() => (setApplied(total), setPlaying(false))} disabled={done}>
          <ChevronsRight className="size-4" aria-hidden="true" />
          Одразу результат
        </button>
        <button type="button" className={btn} onClick={() => (setApplied(0), setPlaying(false))} disabled={applied === 0}>
          <RotateCcw className="size-4" aria-hidden="true" />
          Спочатку
        </button>
        <span className="ml-auto text-xs text-muted tabular-nums">
          Крок {applied} з {total}
        </span>
      </div>

      <p className="mt-3 min-h-[2.5rem] rounded-lg bg-surface-2 px-3 py-2 text-sm leading-relaxed" aria-live="polite">
        {current ? current.note : "Натисніть «Крок», щоб узяти перший рядок таблиці A."}
      </p>

      <div className="mt-3">
        <p className="mb-1 text-xs font-semibold">
          Результат: <span className="tabular-nums">{shownRows.length}</span> {shownRows.length === 1 ? "рядок" : shownRows.length >= 2 && shownRows.length <= 4 ? "рядки" : "рядків"}
          {done && <span className="font-normal text-muted"> (у A — {cfg.left.rows.length}, у B — {cfg.right.rows.length})</span>}
        </p>
        <div className="max-h-72 overflow-auto rounded-lg border border-border">
          <table className="w-full border-collapse font-mono text-xs">
            <thead className="sticky top-0 bg-surface-2">
              <tr>
                {resultCols.map(({ side, c }) => (
                  <th key={`${side}${c}`} className={cn("whitespace-nowrap px-2 py-1 text-left font-semibold", side === "l" ? "text-accent" : "text-emerald-700 dark:text-emerald-400")}>
                    {side === "l" ? cfg.leftAlias : cfg.rightAlias}.{c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <AnimatePresence initial={false}>
                {shownRows.map((row, i) => (
                  <motion.tr key={`${type}-${i}`} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="border-t border-border">
                    {resultCols.map(({ side, c }) => {
                      const v = cellOf(row, side, c);
                      return (
                        <td key={`${side}${c}`} className={cn("whitespace-nowrap px-2 py-1", v === null && "italic text-muted")}>
                          {formatCell(v)}
                        </td>
                      );
                    })}
                  </motion.tr>
                ))}
              </AnimatePresence>
              {shownRows.length === 0 && (
                <tr>
                  <td colSpan={resultCols.length} className="px-2 py-3 text-center font-sans text-muted">
                    Результат поки порожній
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {exploded && (
          <p role="status" className="mt-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm">
            <strong>Вибух рядків.</strong> У результаті {trace.result.length} рядків — більше, ніж у будь-якій із таблиць. Ключ повторюється з обох боків, тому кожен лівий рядок поєднується з кожним правим із тим самим ключем (тут 2 × 2 + 1 = 5). Суми й лічильники після такого JOIN виявляться завищеними.
          </p>
        )}
      </div>
    </VizFrame>
  );
}

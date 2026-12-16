"use client";

import { useEffect, useMemo, useState } from "react";
import { Activity, AlertTriangle, Info, Play, RotateCcw, Square } from "lucide-react";
import dictionary from "@/data/seed/dictionary.json";
import { CodeEditor } from "@/components/sandbox/CodeEditor";
import { useSqlRunner } from "@/components/sandbox/useSqlRunner";
import { SqlEngine, getSharedEngine, type DatasetName } from "@/lib/sql/engine";
import { splitStatements } from "@/lib/sql/split";
import { NODE_HELP, analyzePlan, parsePlan, type ParsedPlan, type PlanNode } from "@/lib/viz/explain";
import { cn } from "@/lib/utils";
import { VizFrame, btn, btnPrimary } from "./VizFrame";

const SCHEMA: Record<string, string[]> = Object.fromEntries((dictionary as { table: string; columns: { name: string }[] }[]).map((t) => [t.table, t.columns.map((c) => c.name)]));

const ms = (v: number | null) => (v === null ? "—" : v < 1 ? `${v.toFixed(2)} мс` : v < 100 ? `${v.toFixed(1)} мс` : `${Math.round(v)} мс`);
const num = (v: number | null) => (v === null ? "—" : v.toLocaleString("uk-UA"));

function NodeView({ node, depth }: { node: PlanNode; depth: number }) {
  const help = NODE_HELP[node.type];
  const isSeq = node.type === "Seq Scan";
  const isIndex = /Index/.test(node.type) && /Scan/.test(node.type);
  return (
    <li>
      <div
        className={cn(
          "rounded-lg border p-2.5",
          node.severity === "hot" && "border-red-500/60 bg-red-500/10",
          node.severity === "warm" && "border-amber-500/60 bg-amber-500/10",
          node.severity === "normal" && "border-border bg-surface",
        )}
      >
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="text-sm font-semibold" title={help}>
            {node.type}
          </span>
          {isSeq && <span className="rounded bg-red-500/15 px-1.5 py-0.5 text-[0.65rem] font-semibold text-red-700 dark:text-red-300">повне сканування</span>}
          {isIndex && <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[0.65rem] font-semibold text-emerald-700 dark:text-emerald-300">через індекс</span>}
          {node.target && <span className="font-mono text-xs text-muted">{node.target}</span>}
          {node.severity !== "normal" && <span className="ml-auto text-[0.7rem] font-semibold">{Math.round(node.share * 100)}% часу</span>}
        </div>

        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
          <div className={cn("h-full rounded-full", node.severity === "hot" ? "bg-red-500" : node.severity === "warm" ? "bg-amber-500" : "bg-accent")} style={{ width: `${Math.max(2, node.share * 100)}%` }} />
        </div>

        <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[0.72rem]">
          <div>
            <dt className="inline text-muted">сам вузол: </dt>
            <dd className="inline font-mono font-medium">{ms(node.selfMs)}</dd>
          </div>
          <div>
            <dt className="inline text-muted">рядків: </dt>
            <dd className="inline font-mono font-medium">
              {num(node.actualRows)}
              {node.estimatedRows !== null && <span className="text-muted"> (очікувалося {num(node.estimatedRows)})</span>}
            </dd>
          </div>
          {node.loops > 1 && (
            <div>
              <dt className="inline text-muted">повторів: </dt>
              <dd className="inline font-mono font-medium">{num(node.loops)}</dd>
            </div>
          )}
          {node.rowsRemoved !== null && node.rowsRemoved > 0 && (
            <div>
              <dt className="inline text-muted">відкинуто фільтром: </dt>
              <dd className="inline font-mono font-medium">{num(node.rowsRemoved)}</dd>
            </div>
          )}
          <div>
            <dt className="inline text-muted">вартість: </dt>
            <dd className="inline font-mono font-medium">{node.cost === null ? "—" : node.cost.toLocaleString("uk-UA", { maximumFractionDigits: 1 })}</dd>
          </div>
        </dl>

        {node.details.length > 0 && (
          <ul className="mt-1.5 space-y-0.5 font-mono text-[0.7rem] text-muted">
            {node.details.map((d) => (
              <li key={d.label + d.value}>
                <span className="font-sans">{d.label}:</span> {d.value}
              </li>
            ))}
          </ul>
        )}
        {help && depth === 0 && <p className="mt-1.5 text-[0.7rem] leading-snug text-muted">{help}</p>}
      </div>
      {node.children.length > 0 && (
        <ul className="ml-4 mt-2 space-y-2 border-l border-border-strong pl-3">
          {node.children.map((c, i) => (
            <NodeView key={i} node={c} depth={depth + 1} />
          ))}
        </ul>
      )}
    </li>
  );
}

export interface ExplainVisualizerProps {
  code?: string;
  dataset?: Exclude<DatasetName, "empty">;
  /** Власна копія бази: можна виконувати CREATE INDEX і дивитися, як змінюється план. */
  writable?: boolean;
  title?: string;
}

/**
 * Приймає один або кілька операторів. Усі, крім останнього, виконуються як є (наприклад, CREATE INDEX),
 * а останній — під EXPLAIN (ANALYZE, FORMAT JSON), і його план малюється деревом.
 */
export default function ExplainVisualizer({ code = "SELECT *\nFROM users\nWHERE id = 777;", dataset = "shopflow", writable = false, title }: ExplainVisualizerProps) {
  const engine = useMemo(() => (writable ? new SqlEngine(dataset, false) : getSharedEngine(dataset)), [dataset, writable]);
  const { state, run, cancel, reset } = useSqlRunner(engine);
  const [sql, setSql] = useState(code);
  const [plan, setPlan] = useState<ParsedPlan | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const running = state.status === "running";

  useEffect(() => (writable ? () => engine.dispose() : undefined), [engine, writable]);

  const show = async () => {
    const statements = splitStatements(sql);
    if (!statements.length || running) return;
    setPlan(null);
    setProblem(null);
    const setup = statements.slice(0, -1);
    const last = statements[statements.length - 1];
    const outcome = await run(`${setup.map((s) => `${s};`).join("\n")}\nEXPLAIN (ANALYZE, FORMAT JSON) ${last};`);
    if (!outcome.ok) return;
    try {
      const final = outcome.results[outcome.results.length - 1];
      setPlan(parsePlan(final.rows[0]?.[0]));
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Не вдалося розібрати план.");
    }
  };

  const hints = plan ? analyzePlan(plan) : [];
  const slowest = plan ? [...plan.nodes].sort((a, b) => (b.selfMs ?? 0) - (a.selfMs ?? 0))[0] : null;

  return (
    <VizFrame
      title={title ?? "План виконання запиту (EXPLAIN ANALYZE)"}
      caption={writable ? "У вас власна копія бази: можна виконати CREATE INDEX на початку і порівняти плани до й після. Виконується останній оператор." : "Останній оператор виконується під EXPLAIN ANALYZE, а план малюється деревом: червоним позначено найдорожчі вузли."}
    >
      <CodeEditor value={sql} onChange={setSql} language="sql" onRun={() => void show()} ariaLabel="Запит для EXPLAIN" schema={SCHEMA} minLines={4} />

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {running ? (
          <button type="button" onClick={cancel} className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-red-700">
            <Square className="size-4" aria-hidden="true" />
            Зупинити
          </button>
        ) : (
          <button type="button" onClick={() => void show()} className={btnPrimary}>
            <Play className="size-4" aria-hidden="true" />
            Показати план
          </button>
        )}
        {(writable || sql !== code) && (
          <button
            type="button"
            className={btn}
            onClick={() => {
              engine.cancel();
              setSql(code);
              setPlan(null);
              setProblem(null);
              reset();
            }}
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            {writable ? "Скинути базу" : "Початковий запит"}
          </button>
        )}
      </div>

      <div className="mt-3" aria-live="polite">
        {state.status === "running" && (
          <p className="text-sm text-muted" role="status">
            {state.progress?.label ?? "Виконую…"}
          </p>
        )}
        {state.status === "error" && (
          <div role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm">
            <p className="font-semibold">{state.error.title}</p>
            <p className="mt-1">{state.error.message}</p>
          </div>
        )}
        {state.status === "cancelled" && <p className="text-sm text-muted">Виконання зупинено.</p>}
        {problem && <p className="text-sm text-red-700 dark:text-red-400">{problem}</p>}
      </div>

      {plan && (
        <div className="mt-3">
          <div className="mb-3 flex flex-wrap items-center gap-x-6 gap-y-1 rounded-lg bg-surface-2 px-3 py-2 text-sm">
            <span className="inline-flex items-center gap-1.5">
              <Activity className="size-4 text-accent" aria-hidden="true" />
              Виконання: <strong className="font-mono">{ms(plan.executionMs)}</strong>
            </span>
            <span>
              Планування: <strong className="font-mono">{ms(plan.planningMs)}</strong>
            </span>
            <span>
              Вузлів: <strong className="font-mono">{plan.nodes.length}</strong>
            </span>
            {slowest && slowest.selfMs !== null && (
              <span>
                Найдорожче: <strong>{slowest.type}</strong>
              </span>
            )}
          </div>
          <ul>
            <NodeView node={plan.root} depth={0} />
          </ul>
          {hints.length > 0 && (
            <ul className="mt-3 space-y-2">
              {hints.map((h) => (
                <li key={h.text} className={cn("flex gap-2 rounded-lg border px-3 py-2 text-sm leading-relaxed", h.level === "warn" ? "border-amber-500/40 bg-amber-500/10" : "border-sky-500/40 bg-sky-500/10")}>
                  {h.level === "warn" ? <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" /> : <Info className="mt-0.5 size-4 shrink-0 text-sky-600 dark:text-sky-400" aria-hidden="true" />}
                  <span>{h.text}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-[0.7rem] text-muted">Час і кількість рядків виміряно під час реального виконання у вашому браузері. Абсолютні цифри залежать від комп’ютера, а співвідношення вузлів і вигляд плану — ні.</p>
        </div>
      )}
    </VizFrame>
  );
}

"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { VizFrame, btn } from "./VizFrame";

interface Node {
  id: string;
  name: string;
  /** Для листка — вихідне значення. */
  base?: number;
  unit?: string;
  op?: "mul" | "add";
  children?: Node[];
}

const TREE: Node = {
  id: "revenue",
  name: "Виручка",
  op: "mul",
  unit: "₴",
  children: [
    {
      id: "traffic",
      name: "Трафік (сесії)",
      op: "add",
      children: [
        { id: "paid", name: "Платний", base: 18000, unit: "сесій" },
        { id: "organic", name: "Органіка", base: 26000, unit: "сесій" },
        { id: "direct", name: "Прямі та реферали", base: 17000, unit: "сесій" },
      ],
    },
    {
      id: "cr",
      name: "Конверсія в купівлю",
      op: "mul",
      children: [
        { id: "view", name: "Дійшли до перегляду товару", base: 0.696, unit: "доля" },
        { id: "cart", name: "Додали до кошика", base: 0.462, unit: "доля" },
        { id: "checkout", name: "Дійшли до оформлення", base: 0.589, unit: "доля" },
        { id: "pay", name: "Оплатили", base: 0.552, unit: "доля" },
      ],
    },
    {
      id: "aov",
      name: "Середній чек",
      op: "mul",
      unit: "₴",
      children: [
        { id: "price", name: "Середня ціна позиції", base: 5000, unit: "₴" },
        { id: "items", name: "Позицій у замовленні", base: 1.78, unit: "шт." },
      ],
    },
  ],
};

function evaluate(node: Node, delta: Record<string, number>): number {
  if (!node.children) return (node.base as number) * (1 + (delta[node.id] ?? 0) / 100);
  const vals = node.children.map((c) => evaluate(c, delta));
  return node.op === "add" ? vals.reduce((a, b) => a + b, 0) : vals.reduce((a, b) => a * b, 1);
}

const fmt = (v: number, unit?: string) => {
  if (unit === "доля") return `${(v * 100).toFixed(1)}%`;
  if (v < 10) return v.toLocaleString("uk-UA", { maximumFractionDigits: 3 });
  return Math.round(v).toLocaleString("uk-UA");
};

/** Дерево декомпозиції виручки: змінюйте листки і дивіться вплив на виручку. */
export default function MetricTree() {
  const [delta, setDelta] = useState<Record<string, number>>({});
  const [selected, setSelected] = useState<string>("paid");

  const baseRevenue = evaluate(TREE, {});
  const revenue = evaluate(TREE, delta);
  const change = (revenue / baseRevenue - 1) * 100;

  const find = (n: Node, id: string): Node | null => (n.id === id ? n : n.children?.map((c) => find(c, id)).find(Boolean) ?? null);
  const sel = find(TREE, selected) as Node;

  const render = (node: Node, depth: number) => {
    const now = evaluate(node, delta);
    const was = evaluate(node, {});
    const d = (now / was - 1) * 100;
    return (
      <li key={node.id}>
        <button
          type="button"
          onClick={() => setSelected(node.id)}
          aria-pressed={selected === node.id}
          className={cn("flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-1.5 text-left text-sm", selected === node.id ? "border-accent bg-accent/15" : "border-border hover:bg-surface-2")}
          style={{ marginLeft: depth * 16, width: `calc(100% - ${depth * 16}px)` }}
        >
          <span>
            <span className="font-semibold">{node.name}</span>
            {node.op && <span className="ml-2 text-xs text-muted">{node.op === "mul" ? "× добуток" : "+ сума"}</span>}
          </span>
          <span className="whitespace-nowrap font-mono text-xs tabular-nums">
            {fmt(now, node.unit)}
            {Math.abs(d) > 0.05 && <span className={cn("ml-2 font-semibold", d > 0 ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400")}>{d > 0 ? "+" : ""}{d.toFixed(1)}%</span>}
          </span>
        </button>
        {node.children && <ul className="mt-1 space-y-1">{node.children.map((c) => render(c, depth + 1))}</ul>}
      </li>
    );
  };

  return (
    <VizFrame title="Дерево метрик: із чого складається виручка" caption="Виручка = Трафік × Конверсія × Середній чек. Оберіть листок дерева і змініть його — зміна «підніметься» до кореня.">
      <div className="grid gap-4 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <ul className="space-y-1" aria-label="Дерево метрик">
          {render(TREE, 0)}
        </ul>
        <div className="space-y-3">
          <div className="rounded-lg border border-border bg-surface-2 p-3">
            <p className="text-xs text-muted">Виручка за умовний місяць</p>
            <p className="font-mono text-2xl font-bold tabular-nums">{Math.round(revenue).toLocaleString("uk-UA")} ₴</p>
            <p className={cn("text-sm font-semibold", Math.abs(change) < 0.05 ? "text-muted" : change > 0 ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400")}>
              {Math.abs(change) < 0.05 ? "без змін" : `${change > 0 ? "+" : ""}${change.toFixed(1)}% до базової`}
            </p>
          </div>
          {sel.children ? (
            <p className="text-sm text-muted">«{sel.name}» обчислюється з власних вузлів ({sel.op === "mul" ? "перемноженням" : "додаванням"}). Оберіть листок дерева (без вкладених вузлів), щоб змінити його.</p>
          ) : (
            <div>
              <label htmlFor="tree-slider" className="block text-sm">
                <span className="flex justify-between gap-2">
                  <span className="text-muted">Зміна «{sel.name}»</span>
                  <span className="font-mono font-semibold tabular-nums">{(delta[sel.id] ?? 0) > 0 ? "+" : ""}{delta[sel.id] ?? 0}%</span>
                </span>
                <input id="tree-slider" type="range" min={-50} max={50} step={1} value={delta[sel.id] ?? 0} onChange={(e) => setDelta((d) => ({ ...d, [sel.id]: Number(e.target.value) }))} className="mt-1 w-full accent-[var(--accent)]" />
              </label>
              <p className="mt-1 text-xs text-muted">Базове значення: {fmt(sel.base as number, sel.unit)}.</p>
            </div>
          )}
          <button type="button" className={btn} onClick={() => setDelta({})}>
            Скинути зміни
          </button>
        </div>
      </div>
      <p className="mt-3 text-sm text-muted">Зверніть увагу: +10% до будь-якого з множників дає +10% до виручки, а +10% до одного каналу трафіку — менше, тому що трафік складається з каналів. Дерево допомагає знайти, який важіль найсильніше впливає на верхню метрику.</p>
    </VizFrame>
  );
}

"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { VizFrame } from "./VizFrame";

type Tri = "TRUE" | "FALSE" | "NULL";
const VALUES: Tri[] = ["TRUE", "FALSE", "NULL"];

const and = (a: Tri, b: Tri): Tri => (a === "FALSE" || b === "FALSE" ? "FALSE" : a === "NULL" || b === "NULL" ? "NULL" : "TRUE");
const or = (a: Tri, b: Tri): Tri => (a === "TRUE" || b === "TRUE" ? "TRUE" : a === "NULL" || b === "NULL" ? "NULL" : "FALSE");
const not = (a: Tri): Tri => (a === "TRUE" ? "FALSE" : a === "FALSE" ? "TRUE" : "NULL");

const tone = (v: Tri) =>
  v === "TRUE"
    ? "bg-emerald-500/20 text-emerald-800 dark:text-emerald-300"
    : v === "FALSE"
      ? "bg-red-500/20 text-red-800 dark:text-red-300"
      : "bg-amber-500/20 text-amber-800 dark:text-amber-300";

function Pill({ v }: { v: Tri }) {
  return <span className={cn("inline-block min-w-[3.6rem] rounded px-1.5 py-0.5 text-center font-mono text-xs font-semibold", tone(v))}>{v}</span>;
}

function Grid({ title, op, a, b }: { title: string; op: (x: Tri, y: Tri) => Tri; a: Tri; b: Tri }) {
  return (
    <div>
      <p className="mb-1 font-mono text-xs font-semibold">{title}</p>
      <table className="border-collapse text-center">
        <thead>
          <tr>
            <th className="p-1">
              <span className="sr-only">Значення</span>
            </th>
            {VALUES.map((v) => (
              <th key={v} className={cn("p-1 font-mono text-[0.7rem] font-semibold", v === b && "text-accent")}>
                {v}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {VALUES.map((x) => (
            <tr key={x}>
              <th className={cn("p-1 pr-2 text-right font-mono text-[0.7rem] font-semibold", x === a && "text-accent")}>{x}</th>
              {VALUES.map((y) => (
                <td key={y} className={cn("p-0.5", x === a && y === b && "rounded outline outline-2 outline-[var(--accent)]")}>
                  <Pill v={op(x, y)} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const TRAPS: { expr: string; result: Tri | "TRUE (1 рядок)" | string; why: string }[] = [
  { expr: "NULL = NULL", result: "NULL", why: "Два невідомі значення не можна назвати рівними. Для перевірки на порожнечу є IS NULL." },
  { expr: "NULL IS NULL", result: "TRUE", why: "IS NULL — єдиний правильний спосіб запитати «значення відсутнє?»." },
  { expr: "1 <> NULL", result: "NULL", why: "Будь-яке порівняння з NULL дає NULL, а не TRUE і не FALSE." },
  { expr: "NULL AND FALSE", result: "FALSE", why: "FALSE перемагає в AND за будь-якого другого операнда, навіть невідомого." },
  { expr: "NULL OR TRUE", result: "TRUE", why: "TRUE перемагає в OR за будь-якого другого операнда." },
  { expr: "1 IN (1, NULL)", result: "TRUE", why: "Знайшлося співпадіння з 1 — решта не має значення." },
  { expr: "2 NOT IN (1, NULL)", result: "NULL", why: "Не доведено, що 2 ≠ NULL, тому весь вираз невідомий. NOT IN з NULL у списку не поверне жодного рядка." },
  { expr: "COALESCE(NULL, 0)", result: "0", why: "COALESCE бере перше значення, яке не NULL." },
  { expr: "NULLIF(5, 5)", result: "NULL", why: "NULLIF повертає NULL, якщо аргументи рівні. Зручно, щоб уникнути ділення на нуль." },
];

export default function NullLogicTable() {
  const [a, setA] = useState<Tri>("TRUE");
  const [b, setB] = useState<Tri>("NULL");
  const [open, setOpen] = useState<number | null>(null);

  return (
    <VizFrame title="Тризначна логіка SQL" caption="У WHERE залишаються лише рядки, де умова дорівнює TRUE. І FALSE, і NULL — відкидаються.">
      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-3">
        {([
          ["A", a, setA],
          ["B", b, setB],
        ] as const).map(([name, value, set]) => (
          <div key={name} role="radiogroup" aria-label={`Значение ${name}`} className="flex items-center gap-2">
            <span className="font-mono text-sm font-semibold">{name} =</span>
            {VALUES.map((v) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={value === v}
                onClick={() => set(v)}
                className={cn("rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold", value === v ? "border-accent-border bg-accent-soft text-accent" : "border-border text-muted hover:bg-surface-2")}
              >
                {v}
              </button>
            ))}
          </div>
        ))}
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-x-8 gap-y-2 rounded-lg bg-surface-2 px-4 py-3 font-mono text-sm" aria-live="polite">
        <span>
          A AND B = <Pill v={and(a, b)} />
        </span>
        <span>
          A OR B = <Pill v={or(a, b)} />
        </span>
        <span>
          NOT A = <Pill v={not(a)} />
        </span>
      </div>

      <div className="flex flex-wrap gap-x-8 gap-y-5">
        <Grid title="A AND B" op={and} a={a} b={b} />
        <Grid title="A OR B" op={or} a={a} b={b} />
        <div>
          <p className="mb-1 font-mono text-xs font-semibold">NOT A</p>
          <table className="border-collapse">
            <tbody>
              {VALUES.map((x) => (
                <tr key={x}>
                  <th className={cn("p-1 pr-2 text-right font-mono text-[0.7rem] font-semibold", x === a && "text-accent")}>{x}</th>
                  <td className={cn("p-0.5", x === a && "rounded outline outline-2 outline-[var(--accent)]")}>
                    <Pill v={not(x)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-6">
        <p className="mb-2 text-sm font-semibold">Пастки з NULL: що поверне вираз?</p>
        <ul className="divide-y divide-border rounded-lg border border-border">
          {TRAPS.map((t, i) => (
            <li key={t.expr}>
              <button type="button" onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i} className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-surface-2">
                <code className="font-mono text-xs">{t.expr}</code>
                {open === i ? <span className="font-mono text-xs font-semibold text-accent">{t.result}</span> : <span className="text-xs text-muted">показати відповідь</span>}
              </button>
              {open === i && <p className="bg-surface-2 px-3 py-2 text-sm leading-relaxed">{t.why}</p>}
            </li>
          ))}
        </ul>
      </div>
    </VizFrame>
  );
}

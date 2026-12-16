"use client";

import { useEffect, useMemo, useState } from "react";
import { Sheet, a1, parseA1, type CellRef } from "@/lib/excel/engine";
import { shiftFormula, withMode, type RefMode } from "@/lib/excel/refs";
import { cn } from "@/lib/utils";
import { VizFrame } from "./VizFrame";

const MODES: { id: RefMode; label: string; hint: string }[] = [
  { id: "relative", label: "A1", hint: "відносна: рухається і по рядках, і по стовпцях" },
  { id: "absolute", label: "$A$1", hint: "абсолютна: взагалі не рухається" },
  { id: "mixed-row", label: "A$1", hint: "рядок закріплено, стовпець рухається" },
  { id: "mixed-col", label: "$A1", hint: "стовпець закріплено, рядок рухається" },
];

const SIZE = 5; // таблиця множення 5×5: заголовки в рядку 1 і стовпці A

/** Копіювання формули мишею: як змінюються посилання і навіщо $ потрібен у таблиці множення. */
export default function AbsoluteRefVisualizer() {
  const [left, setLeft] = useState<RefMode>("relative");
  const [right, setRight] = useState<RefMode>("relative");
  const [sel, setSel] = useState<CellRef>({ col: 2, row: 2 });

  const base = `=${withMode("A2", left)}*${withMode("B1", right)}`;

  const data = useMemo(() => {
    const grid: (string | number | null)[][] = Array.from({ length: SIZE + 1 }, () => Array(SIZE + 1).fill(null));
    for (let i = 1; i <= SIZE; i++) {
      grid[0][i] = i;
      grid[i][0] = i;
    }
    return grid;
  }, []);

  // Копіюємо формулу з B2 у всі клітинки B2:F6 і рахуємо справжнім рушієм.
  const filled = useMemo(() => {
    const sheet = new Sheet(data, { rows: SIZE + 1, cols: SIZE + 1 });
    const cells: { formula: string; value: string; ok: boolean }[][] = [];
    for (let r = 1; r <= SIZE; r++) {
      const line: { formula: string; value: string; ok: boolean }[] = [];
      for (let c = 1; c <= SIZE; c++) {
        const formula = shiftFormula(base, r - 1, c - 1);
        sheet.set({ col: c, row: r }, formula);
        const v = sheet.value({ col: c, row: r });
        line.push({ formula, value: v === null ? "" : typeof v === "object" ? v.error : String(v), ok: typeof v === "number" && v === r * c });
      }
      cells.push(line);
    }
    sheet.destroy();
    return cells;
  }, [data, base]);

  const allCorrect = filled.every((row) => row.every((c) => c.ok));
  const cur = sel.row >= 1 && sel.col >= 1 ? filled[sel.row - 1]?.[sel.col - 1] : undefined;
  const refs = useMemo(() => {
    if (!cur) return new Set<string>();
    const out = new Set<string>();
    for (const m of cur.formula.matchAll(/\$?[A-Z]{1,3}\$?\d+/g)) {
      const ref = parseA1(m[0]);
      if (ref) out.add(`${ref.col},${ref.row}`);
    }
    return out;
  }, [cur]);

  useEffect(() => setSel({ col: 2, row: 2 }), [base]);

  const picker = (value: RefMode, set: (m: RefMode) => void, name: string) => (
    <div role="radiogroup" aria-label={name} className="flex flex-wrap gap-1.5">
      {MODES.map((m) => (
        <button key={m.id} type="button" role="radio" aria-checked={value === m.id} onClick={() => set(m.id)} className={cn("rounded-lg border px-2.5 py-1 font-mono text-sm", value === m.id ? "border-accent bg-accent/15 font-semibold" : "border-border hover:bg-surface-2")}>
          {m.label}
        </button>
      ))}
    </div>
  );

  return (
    <VizFrame title="Копіювання формули і типи посилань" caption="Формула з B2 «протягується» на всю таблицю B2:F6. Завдання — отримати таблицю множення (у клітинці на перетині рядка i і стовпця j має бути i · j).">
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div className="space-y-4">
          <div>
            <p className="mb-1.5 text-xs font-semibold text-muted">Перший множник (зі стовпця A)</p>
            {picker(left, setLeft, "Тип першого посилання")}
            <p className="mt-1 text-xs text-muted">{MODES.find((m) => m.id === left)?.hint}</p>
          </div>
          <div>
            <p className="mb-1.5 text-xs font-semibold text-muted">Другий множник (з рядка 1)</p>
            {picker(right, setRight, "Тип другого посилання")}
            <p className="mt-1 text-xs text-muted">{MODES.find((m) => m.id === right)?.hint}</p>
          </div>
          <div className="rounded-lg border border-border bg-surface-2 p-3">
            <p className="text-xs text-muted">Формула в B2:</p>
            <p className="font-mono text-lg font-semibold">{base}</p>
            <p className="mt-2 text-xs text-muted">Обрано клітинку {a1(sel)}:</p>
            <p className="font-mono text-sm">{cur ? cur.formula : "—"}</p>
          </div>
          <p className={cn("rounded-lg border px-3 py-2 text-sm font-semibold", allCorrect ? "border-emerald-500/60 bg-emerald-500/10" : "border-amber-500/60 bg-amber-500/10")} role="status">
            {allCorrect ? "Правильно: скрізь i · j. Закріплено саме ті частини посилань, що потрібні ($A2 і B$1)." : "Таблиця неправильна: частина посилань «з’їхала». Закріпіть стовпець у першого множника і рядок у другого."}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="border-collapse text-sm" aria-label="Таблиця після копіювання формули">
            <thead>
              <tr>
                <th className="w-8 border border-border bg-surface-2">
                  <span className="sr-only">Рядки</span>
                </th>
                {Array.from({ length: SIZE + 1 }, (_, c) => (
                  <th key={c} className="min-w-[3.2rem] border border-border bg-surface-2 px-2 py-1 text-xs font-medium text-muted">
                    {String.fromCharCode(65 + c)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: SIZE + 1 }, (_, r) => (
                <tr key={r}>
                  <th className="border border-border bg-surface-2 px-2 text-xs font-medium text-muted">{r + 1}</th>
                  {Array.from({ length: SIZE + 1 }, (_, c) => {
                    const isHeader = r === 0 || c === 0;
                    const cell = !isHeader ? filled[r - 1][c - 1] : undefined;
                    const key = `${c},${r}`;
                    return (
                      <td
                        key={c}
                        onClick={() => !isHeader && setSel({ col: c, row: r })}
                        className={cn(
                          "h-9 border border-border px-2 text-right font-mono tabular-nums",
                          isHeader ? "bg-surface-2 font-semibold" : "cursor-pointer",
                          cell && !cell.ok && "bg-rose-500/15",
                          cell?.ok && "bg-emerald-500/10",
                          refs.has(key) && "outline outline-2 -outline-offset-2 outline-sky-500",
                          sel.col === c && sel.row === r && "ring-2 ring-[var(--accent)]",
                        )}
                      >
                        {isHeader ? (r === 0 && c === 0 ? "" : (data[r][c] as number)) : cell?.value}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-muted">Натисніть на клітинку, щоб побачити її формулу; блакитною рамкою позначено клітинки, на які вона посилається. Рожевим виділено неправильні значення.</p>
        </div>
      </div>
    </VizFrame>
  );
}

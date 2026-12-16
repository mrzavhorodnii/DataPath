"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import { explainFormula, type ExplainStep } from "@/lib/excel/explain";
import { cn } from "@/lib/utils";
import { VizFrame, btn, btnPrimary } from "./VizFrame";

const DATA: (string | number | null)[][] = [
  ["Товар", "Категорія", "Ціна", "Кільк.", "Знижка"],
  ["Чай", "Напої", 120, 3, 0],
  ["Кава", "Напої", 450, 1, 50],
  ["Печиво", "Їжа", 150, 4, 0],
  ["Мед", "Їжа", 610, 2, 100],
  ["Цукор", "Їжа", 90, 5, 0],
];

const PRESETS = [
  '=IF(SUM(C2:C6)>1000,"Дорогий кошик","Дешевий")',
  '=SUMIFS(C2:C6,B2:B6,"Їжа")/COUNTIF(B2:B6,"Їжа")',
  '=IFERROR(INDEX(A2:A6,MATCH(MAX(C2:C6),C2:C6,0)),"немає")',
  "=ROUND(SUMPRODUCT(C2:C6,D2:D6)-SUM(E2:E6),0)",
];

function show(value: ExplainStep["value"]): string {
  if (value === null) return "(порожньо)";
  if (typeof value === "object") return value.error;
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  if (typeof value === "number") return String(Number(value.toPrecision(10)));
  return `"${value}"`;
}

/** Покрокове обчислення формули — як «Обчислити формулу» на вкладці «Формули». */
export default function FormulaExplainer({ initial }: { initial?: string }) {
  const [input, setInput] = useState(initial ?? PRESETS[0]);
  const [step, setStep] = useState(0);

  const steps = useMemo(() => {
    try {
      return explainFormula(input, DATA);
    } catch {
      return [] as ExplainStep[];
    }
  }, [input]);

  const canonical = input.replace(/^=/, "");
  const current = steps[Math.min(step, steps.length - 1)];
  const reset = () => setStep(0);

  const setPreset = (p: string) => {
    setInput(p);
    setStep(0);
  };

  return (
    <VizFrame title="Обчислити формулу по кроках" caption="Спочатку обчислюються найвнутрішші вирази, потім зовнішні. Змініть формулу або оберіть приклад.">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {PRESETS.map((p, i) => (
          <button key={p} type="button" onClick={() => setPreset(p)} className="rounded-lg border border-border px-2.5 py-1 text-xs hover:bg-surface-2">
            Приклад {i + 1}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto">
        <table className="mb-3 border-collapse text-xs" aria-label="Дані для формули">
          <tbody>
            {DATA.map((row, r) => (
              <tr key={r}>
                <th className="border border-border bg-surface-2 px-2 text-muted">{r + 1}</th>
                {row.map((v, c) => (
                  <td key={c} className={cn("border border-border px-2 py-0.5", r === 0 && "bg-surface-2 font-semibold", typeof v === "number" && "text-right tabular-nums")}>
                    {v}
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <td className="border-0 pt-1 text-muted" colSpan={6}>
                Стовпці: A — товар, B — категорія, C — ціна, D — кількість, E — знижка.
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <label className="block text-sm">
        <span className="text-muted">Формула</span>
        <input
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setStep(0);
          }}
          spellCheck={false}
          className="mt-1 w-full rounded-lg border border-border bg-bg px-3 py-2 font-mono text-sm"
        />
      </label>

      {steps.length > 0 && current ? (
        <div className="mt-4">
          <p className="mb-1 text-xs font-semibold text-muted">
            Крок {Math.min(step, steps.length - 1) + 1} з {steps.length}
          </p>
          <p className="rounded-lg border border-border bg-surface-2 p-3 font-mono text-sm" aria-live="polite">
            =
            {(() => {
              const body = canonical;
              const i = body.indexOf(current.text);
              if (i < 0) return body;
              return (
                <>
                  {body.slice(0, i)}
                  <mark className="rounded bg-accent/25 px-0.5 text-fg">{current.text}</mark>
                  {body.slice(i + current.text.length)}
                </>
              );
            })()}
          </p>
          <p className="mt-2 text-sm">
            <span className="font-mono">{current.text}</span> <span className="text-muted">→</span> <span className="font-mono font-semibold">{show(current.value)}</span>
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" className={btn} disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>
              <ChevronLeft className="size-4" aria-hidden="true" /> Назад
            </button>
            <button type="button" className={btnPrimary} disabled={step >= steps.length - 1} onClick={() => setStep((s) => Math.min(steps.length - 1, s + 1))}>
              Обчислити <ChevronRight className="size-4" aria-hidden="true" />
            </button>
            <button type="button" className={btn} onClick={reset}>
              <RotateCcw className="size-4" aria-hidden="true" /> Спочатку
            </button>
          </div>
          <ol className="mt-3 space-y-1 text-xs text-muted">
            {steps.map((s, i) => (
              <li key={i} className={cn(i === Math.min(step, steps.length - 1) && "font-semibold text-fg")}>
                <span className="font-mono">{s.text}</span> → <span className="font-mono">{show(s.value)}</span>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <p className="mt-3 text-sm text-rose-700 dark:text-rose-400">Не вдалося розібрати формулу: перевірте дужки та роздільники.</p>
      )}
    </VizFrame>
  );
}

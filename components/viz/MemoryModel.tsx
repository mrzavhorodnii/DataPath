"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import { MEMORY_SCENARIOS, type MemScenario } from "@/lib/viz/memory";
import { cn } from "@/lib/utils";
import { VizFrame, btn, btnPrimary } from "./VizFrame";

/** Кольори об’єктів: ім’я та об’єкт, на який воно вказує, пофарбовані однаково. */
const COLORS = [
  { chip: "border-sky-500/70 bg-sky-500/15", dot: "bg-sky-500" },
  { chip: "border-amber-500/70 bg-amber-500/15", dot: "bg-amber-500" },
  { chip: "border-emerald-500/70 bg-emerald-500/15", dot: "bg-emerald-500" },
  { chip: "border-violet-500/70 bg-violet-500/15", dot: "bg-violet-500" },
  { chip: "border-rose-500/70 bg-rose-500/15", dot: "bg-rose-500" },
];

const colorOf = (scenario: MemScenario, id: string) => {
  const all = [...new Set(scenario.steps.flatMap((s) => Object.keys(s.objects)))].sort();
  return COLORS[all.indexOf(id) % COLORS.length];
};

export default function MemoryModel({ scenario: initial = "alias" }: { scenario?: string }) {
  const [id, setId] = useState(initial);
  const [step, setStep] = useState(0);
  const scenario = MEMORY_SCENARIOS.find((s) => s.id === id) ?? MEMORY_SCENARIOS[0];
  const current = scenario.steps[step];
  const label = (objId: string) => `#${objId.slice(1)}`;

  return (
    <VizFrame title="Модель пам’яті: імена й об’єкти" caption="Змінна в Python — це ім’я, що вказує на об’єкт. Колір показує, на який саме об’єкт посилається кожне ім’я.">
      <div className="mb-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Сценарій">
        {MEMORY_SCENARIOS.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={s.id === scenario.id}
            onClick={() => {
              setId(s.id);
              setStep(0);
            }}
            className={cn("rounded-lg border px-3 py-1.5 text-sm", s.id === scenario.id ? "border-accent bg-accent/15 font-semibold" : "border-border hover:bg-surface-2")}
          >
            {s.title}
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <pre className="overflow-x-auto rounded-lg border border-border bg-surface-2 p-3 font-mono text-xs leading-7">
          {scenario.lines.map((l, i) => (
            <div key={i} className={cn("-mx-3 px-3", i === current.line && "bg-accent/20 font-semibold")}>
              <span className="mr-3 select-none text-muted">{i + 1}</span>
              {l}
            </div>
          ))}
        </pre>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="mb-1.5 text-xs font-semibold text-muted">Імена</p>
            <ul className="space-y-1.5">
              {Object.entries(current.names).map(([name, obj]) => (
                <li key={name} className={cn("flex items-center justify-between gap-2 rounded-md border px-2 py-1.5 font-mono text-xs", colorOf(scenario, obj).chip)}>
                  <span className="font-semibold">{name}</span>
                  <span className="text-muted">→ {label(obj)}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="mb-1.5 text-xs font-semibold text-muted">Об’єкти в пам’яті</p>
            <ul className="space-y-1.5">
              {Object.entries(current.objects).map(([obj, o]) => (
                <li key={obj} className={cn("rounded-md border px-2 py-1.5 font-mono text-xs", colorOf(scenario, obj).chip)}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{label(obj)}</span>
                    <span className="text-muted">
                      {o.type} · {o.mutable ? "змінюваний" : "незмінюваний"}
                    </span>
                  </div>
                  <div className="mt-0.5 break-all">{o.repr}</div>
                  {o.children && (
                    <div className="mt-1 flex flex-wrap items-center gap-1 text-muted">
                      зберігає:
                      {o.children.map((c) => (
                        <span key={c} className="inline-flex items-center gap-1 rounded border border-border px-1">
                          <span className={cn("size-2 rounded-full", colorOf(scenario, c).dot)} aria-hidden="true" />
                          {label(c)}
                        </span>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <p className="mt-4 min-h-12 rounded-lg bg-surface-2 px-3 py-2 text-sm" aria-live="polite">
        {current.note}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" className={btn} onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0} aria-label="Крок назад">
          <ChevronLeft className="size-4" aria-hidden="true" />
        </button>
        <button type="button" className={btnPrimary} onClick={() => setStep((s) => Math.min(scenario.steps.length - 1, s + 1))} disabled={step >= scenario.steps.length - 1}>
          Крок
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
        <button type="button" className={btn} onClick={() => setStep(0)} disabled={step === 0}>
          <RotateCcw className="size-4" aria-hidden="true" />
          Спочатку
        </button>
        <span className="text-xs text-muted">
          Крок {step + 1} з {scenario.steps.length}
        </span>
      </div>
    </VizFrame>
  );
}

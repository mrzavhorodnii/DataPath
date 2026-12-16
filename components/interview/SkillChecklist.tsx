"use client";

import { useMemo } from "react";
import { useHydrated, useProgress } from "@/lib/progress/store";
import { cn } from "@/lib/utils";

interface Group {
  title: string;
  items: string[];
}

/** Контрольний список навичок для самоперевірки: позначки зберігаються в загальному прогресі й потрапляють в експорт. */
export default function SkillChecklist({ id, groups }: { id: string; groups: Group[] }) {
  const hydrated = useHydrated();
  const stored = useProgress((s) => s.checklist);
  const toggle = useProgress((s) => s.toggleChecklist);
  const state: Record<string, boolean> = hydrated ? stored : {};

  const keyOf = (g: number, i: number) => `${id}:${g}:${i}`;
  const total = useMemo(() => groups.reduce((a, g) => a + g.items.length, 0), [groups]);
  const done = groups.reduce((a, g, gi) => a + g.items.filter((_, ii) => state[keyOf(gi, ii)]).length, 0);
  const pct = total ? Math.round((done / total) * 100) : 0;


  return (
    <div className="not-prose my-6 rounded-xl border border-border bg-surface p-4">
      <div className="flex items-center justify-between text-sm">
        <p className="font-semibold">
          Відмічено: {done} з {total} ({pct}%)
        </p>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Відмічено пунктів">
        <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {groups.map((g, gi) => (
          <fieldset key={g.title} className="min-w-0">
            <legend className="mb-1 text-sm font-semibold">{g.title}</legend>
            <ul className="space-y-1">
              {g.items.map((item, ii) => {
                const k = keyOf(gi, ii);
                return (
                  <li key={k}>
                    <label className={cn("flex cursor-pointer items-start gap-2 text-sm leading-snug", state[k] && "text-muted line-through")}>
                      <input type="checkbox" checked={Boolean(state[k])} onChange={() => toggle(k)} className="mt-0.5 size-4 shrink-0 accent-accent" />
                      <span>{item}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </fieldset>
        ))}
      </div>
    </div>
  );
}

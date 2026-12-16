"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { PAIRS, PAIR_CATEGORIES, withImports } from "@/lib/sandbox/crosswalk";
import { cn } from "@/lib/utils";
import SqlSandbox from "./SqlSandbox";
import PythonSandbox from "./PythonSandbox";

/** Пари «SQL ↔ Pandas», які можна запустити: обидва коди виконуються, результати можна порівняти (і вони перевіряються автоматично). */
export default function SqlPandasTable({ category }: { category?: (typeof PAIR_CATEGORIES)[number] }) {
  const pairs = PAIRS.filter((p) => !category || p.category === category);
  const [open, setOpen] = useState<number | null>(0);

  return (
    <div className="not-prose my-6 divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
      {pairs.map((p, i) => {
        const isOpen = open === i;
        return (
          <section key={p.title} aria-label={p.title}>
            <h3>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? null : i)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-semibold hover:bg-surface-2"
              >
                <span>
                  <span className="mr-2 font-mono text-xs text-muted">{String(i + 1).padStart(2, "0")}</span>
                  {p.title}
                </span>
                <ChevronDown className={cn("size-4 shrink-0 transition-transform", isOpen && "rotate-180")} aria-hidden="true" />
              </button>
            </h3>
            {isOpen && (
              <div className="grid gap-4 border-t border-border p-4 lg:grid-cols-2">
                <div className="min-w-0">
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">SQL</p>
                  <SqlSandbox code={p.sql} minLines={3} title="PostgreSQL" />
                </div>
                <div className="min-w-0">
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">Pandas</p>
                  <PythonSandbox code={withImports(p.pandas)} datasets={p.datasets} minLines={3} title="Pandas" />
                </div>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

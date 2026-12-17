"use client";

import { useEffect, useState } from "react";
import { Database, Terminal } from "lucide-react";
import { useToolPreference, type ToolChoice } from "@/components/lesson/ToolContext";
import type { DatasetName } from "@/lib/sql/engine";
import { cn } from "@/lib/utils";
import { VizFrame } from "./VizFrame";
import PythonSandbox from "@/components/sandbox/PythonSandbox";
import SqlSandbox from "@/components/sandbox/SqlSandbox";

interface Props {
  title?: string;
  caption?: string;
  sql: string;
  python: string;
  datasets?: string[];
  dataset?: DatasetName;
  defaultTab?: ToolChoice;
  /**
   * Чи має Python-частина повертати таблицю, ідентичну SQL (перевіряється в verify:exercises).
   * За замовчуванням true; для прикладів із графіками чи симуляціями передайте false.
   */
  compare?: boolean;
}

/** Приклад на двох рушіях: Python (Pandas) і SQL (PostgreSQL). */
export default function MetricsSandbox({
  title = "Один результат — два способи",
  caption,
  sql,
  python,
  datasets = [],
  dataset = "shopflow",
  defaultTab = "sql",
  compare = true,
}: Props) {
  const pref = useToolPreference();
  const [tab, setTab] = useState<ToolChoice>(() => pref?.tool ?? defaultTab);
  const [visited, setVisited] = useState<{ python: boolean; sql: boolean }>(() => ({
    python: tab === "python",
    sql: tab === "sql",
  }));

  useEffect(() => {
    if (!pref?.tool) return;
    setTab(pref.tool);
    setVisited((v) => (v[pref.tool!] ? v : { ...v, [pref.tool!]: true }));
  }, [pref?.tool, pref?.version]);

  const pick = (next: ToolChoice) => {
    setTab(next);
    setVisited((v) => (v[next] ? v : { ...v, [next]: true }));
  };

  const resolvedCaption =
    caption ??
    (compare
      ? "Той самий показник рахується SQL-запитом і кодом на Pandas. Результати мають збігатися — запустіть обидва."
      : "Приклад можна запустити у Python (Pandas) або SQL (PostgreSQL) — перемикайте вкладки.");

  return (
    <VizFrame title={title} caption={resolvedCaption}>
      <div className="mb-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Спосіб розрахунку">
        {(
          [
            ["python", "Python (Pandas)", Terminal],
            ["sql", "SQL (PostgreSQL)", Database],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => pick(id)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm transition-colors",
              tab === id ? "border-accent bg-accent/15 font-semibold" : "border-border hover:bg-surface-2",
            )}
          >
            <Icon className="size-3.5" aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
      {(visited.sql || tab === "sql") && (
        <div hidden={tab !== "sql"}>
          <SqlSandbox code={sql} dataset={dataset} />
        </div>
      )}
      {(visited.python || tab === "python") && (
        <div hidden={tab !== "python"}>
          <PythonSandbox code={python} datasets={datasets} />
        </div>
      )}
    </VizFrame>
  );
}

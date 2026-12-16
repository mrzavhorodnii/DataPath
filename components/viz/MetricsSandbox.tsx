"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { VizFrame } from "./VizFrame";
import PythonSandbox from "@/components/sandbox/PythonSandbox";
import SqlSandbox from "@/components/sandbox/SqlSandbox";

interface Props {
  title?: string;
  sql: string;
  python: string;
  datasets?: string[];
}

/** Одна метрика — два способи розрахунку на даних ShopFlow: SQL і Pandas. */
export default function MetricsSandbox({ title = "Один результат — два способи", sql, python, datasets = [] }: Props) {
  const [tab, setTab] = useState<"sql" | "python">("sql");
  return (
    <VizFrame title={title} caption="Той самий показник рахується SQL-запитом і кодом на Pandas. Результати мають збігатися — запустіть обидва.">
      <div className="mb-3 flex gap-1.5" role="tablist" aria-label="Спосіб розрахунку">
        {(
          [
            ["sql", "SQL (PostgreSQL)"],
            ["python", "Python (Pandas)"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={cn("rounded-lg border px-3 py-1.5 text-sm", tab === id ? "border-accent bg-accent/15 font-semibold" : "border-border hover:bg-surface-2")}>
            {label}
          </button>
        ))}
      </div>
      {tab === "sql" ? <SqlSandbox code={sql} /> : <PythonSandbox code={python} datasets={datasets} />}
    </VizFrame>
  );
}

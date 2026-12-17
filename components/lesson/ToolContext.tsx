"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { Database, Terminal } from "lucide-react";
import { cn } from "@/lib/utils";

export type ToolChoice = "python" | "sql";

const STORAGE_KEY = "datapath:tool:v1";

interface ToolPreferenceValue {
  tool: ToolChoice | null;
  /** Збільшується при кліку в загальному перемикачі уроку, щоб синхронізувати всі картки на сторінці. */
  version: number;
  setTool: (tool: ToolChoice) => void;
}

const ToolContext = createContext<ToolPreferenceValue | null>(null);

function readStored(): ToolChoice | null {
  try {
    const v = window.localStorage.getItem(STORAGE_KEY);
    return v === "python" || v === "sql" ? v : null;
  } catch {
    return null;
  }
}

export function ToolPreferenceProvider({ children }: { children: ReactNode }) {
  const [tool, setToolState] = useState<ToolChoice | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const saved = readStored();
    if (saved) setToolState(saved);
  }, []);

  const setTool = useCallback((next: ToolChoice) => {
    setToolState(next);
    setVersion((v) => v + 1);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* приватний режим */
    }
  }, []);

  return <ToolContext.Provider value={{ tool, version, setTool }}>{children}</ToolContext.Provider>;
}

export function useToolPreference() {
  return useContext(ToolContext);
}

/** Перемикач інструменту за замовчуванням для всього уроку (статистика й метрики). */
export function ToolSwitchBar() {
  const ctx = useToolPreference();
  if (!ctx) return null;
  const { tool, setTool } = ctx;

  return (
    <div
      className="not-prose mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-xs"
      role="group"
      aria-label="Інструмент за замовчуванням для прикладів і завдань"
    >
      <span className="font-medium text-muted">Приклади і практика:</span>
      <div className="inline-flex rounded-lg border border-border bg-bg p-0.5">
        {(
          [
            ["python", "Python (Pandas)", Terminal],
            ["sql", "SQL (PostgreSQL)", Database],
          ] as const
        ).map(([id, label, Icon]) => {
          const active = tool === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => setTool(id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                active ? "bg-accent text-bg font-semibold" : "text-muted hover:text-fg",
              )}
            >
              <Icon className="size-3.5" aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </div>
      <span className="text-muted">Можна перемикати окремо на кожному прикладі й завданні.</span>
    </div>
  );
}

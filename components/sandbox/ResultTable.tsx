"use client";

import type { Cell } from "@/lib/sql/engine";
import { cn } from "@/lib/utils";

interface ResultTableProps {
  columns: string[];
  rows: Cell[][];
  /** Скільки рядків реально повернув запит (якщо більше, ніж rows). */
  totalRows?: number;
  /** Скільки рядків показувати. */
  limit?: number;
  caption?: string;
}

const NUMBER = /^-?\d+(\.\d+)?$/;

function formatCell(value: Cell): { text: string; kind: "null" | "number" | "text" | "bool" | "json" } {
  if (value === null || value === undefined) return { text: "NULL", kind: "null" };
  if (typeof value === "number") return { text: String(value), kind: "number" };
  if (typeof value === "boolean") return { text: String(value), kind: "bool" };
  if (typeof value === "string") return { text: value, kind: NUMBER.test(value) ? "number" : "text" };
  return { text: JSON.stringify(value), kind: "json" };
}

export function ResultTable({ columns, rows, totalRows, limit = 500, caption }: ResultTableProps) {
  const shown = rows.slice(0, limit);
  const total = totalRows ?? rows.length;

  if (!columns.length) return null;
  return (
    <div>
      <div className="max-h-96 overflow-auto rounded-xl border border-border bg-surface">
        <table className="w-full border-collapse text-left font-mono text-[0.8125rem]">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead className="sticky top-0 z-10 bg-surface-2 text-xs">
            <tr>
              <th scope="col" className="w-10 border-b border-border px-3 py-2 text-right font-normal text-muted" aria-label="Номер рядка" />
              {columns.map((c, i) => (
                <th key={i} scope="col" className="whitespace-nowrap border-b border-border px-3 py-2 font-semibold">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((row, r) => (
              <tr key={r} className="odd:bg-transparent even:bg-surface-2/40">
                <th scope="row" className="px-3 py-1.5 text-right text-xs font-normal text-muted">
                  {r + 1}
                </th>
                {row.map((cell, c) => {
                  const f = formatCell(cell);
                  return (
                    <td
                      key={c}
                      title={f.text.length > 40 ? f.text : undefined}
                      className={cn(
                        "max-w-[22rem] truncate whitespace-nowrap px-3 py-1.5",
                        f.kind === "number" && "text-right tabular-nums",
                        f.kind === "null" && "italic text-muted",
                        f.kind === "bool" && "text-[var(--syn-number)]",
                      )}
                    >
                      {f.text}
                    </td>
                  );
                })}
              </tr>
            ))}
            {shown.length === 0 && (
              <tr>
                <td colSpan={columns.length + 1} className="px-3 py-4 text-center font-sans text-muted">
                  Немає рядків
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {total > shown.length && (
        <p className="mt-1.5 text-xs text-muted">
          Показано перші {shown.length} з {total.toLocaleString("uk-UA")} рядків.
        </p>
      )}
    </div>
  );
}

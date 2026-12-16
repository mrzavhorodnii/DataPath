"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SqlCancelled, SqlError, type Progress, type SqlEngine, type SqlResultSet } from "@/lib/sql/engine";
import { locateError, translateSqlError, type TranslatedError } from "@/lib/sql/errors";

export interface RunError extends TranslatedError {
  location: { line: number; column: number } | null;
}

export type RunState =
  | { status: "idle" }
  | { status: "running"; progress: Progress | null }
  | { status: "done"; results: SqlResultSet[]; elapsedMs: number }
  | { status: "error"; error: RunError }
  | { status: "cancelled" };

export type RunOutcome = { ok: true; results: SqlResultSet[]; elapsedMs: number } | { ok: false; error: RunError | null };

/** Запуск SQL у рушії зі станом для інтерфейсу: прогрес завантаження, помилки українською, скасування. */
export function useSqlRunner(engine: SqlEngine) {
  const [state, setState] = useState<RunState>({ status: "idle" });
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const run = useCallback(
    async (sql: string, maxRows = 1000): Promise<RunOutcome> => {
      const set = (s: RunState) => alive.current && setState(s);
      set({ status: "running", progress: null });
      try {
        const res = await engine.run(sql, {
          maxRows,
          onProgress: (progress) => set({ status: "running", progress }),
        });
        set({ status: "done", results: res.results, elapsedMs: res.elapsedMs });
        return { ok: true, ...res };
      } catch (e) {
        if (e instanceof SqlCancelled) {
          set({ status: "cancelled" });
          return { ok: false, error: null };
        }
        const raw = e instanceof SqlError ? e : { message: e instanceof Error ? e.message : String(e), position: undefined };
        const error: RunError = {
          ...translateSqlError(raw),
          location: locateError(sql, (raw as { position?: number }).position),
        };
        set({ status: "error", error });
        return { ok: false, error };
      }
    },
    [engine],
  );

  const cancel = useCallback(() => engine.cancel(), [engine]);
  const reset = useCallback(() => setState({ status: "idle" }), []);

  return { state, run, cancel, reset };
}

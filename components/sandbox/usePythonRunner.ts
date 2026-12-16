"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PyCancelled, getPythonEngine, type PyProgress, type PyRunResult } from "@/lib/python/client";

export type PyState =
  | { status: "idle" }
  | { status: "running"; progress: PyProgress | null }
  | { status: "done"; result: PyRunResult }
  | { status: "failed"; message: string }
  | { status: "cancelled" };

export type PyOutcome = { ok: true; result: PyRunResult } | { ok: false };

/** Запуск Python у спільному воркері зі станом для інтерфейсу. */
export function usePythonRunner(sandboxId: string) {
  const [state, setState] = useState<PyState>({ status: "idle" });
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const run = useCallback(
    async (code: string, options: { datasets?: string[]; capture?: string; maxRows?: number } = {}): Promise<PyOutcome> => {
      const set = (s: PyState) => alive.current && setState(s);
      set({ status: "running", progress: null });
      try {
        const result = await getPythonEngine().run(sandboxId, code, {
          ...options,
          onProgress: (progress) => set({ status: "running", progress }),
        });
        set({ status: "done", result });
        return { ok: true, result };
      } catch (e) {
        if (e instanceof PyCancelled) set({ status: "cancelled" });
        else set({ status: "failed", message: e instanceof Error ? e.message : String(e) });
        return { ok: false };
      }
    },
    [sandboxId],
  );

  const cancel = useCallback(() => getPythonEngine().cancel(), []);
  const resetNamespace = useCallback(async () => {
    setState({ status: "idle" });
    try {
      await getPythonEngine().resetNamespace(sandboxId);
    } catch {
      /* воркер міг бути зупинений — простір імен і так порожній */
    }
  }, [sandboxId]);

  return { state, run, cancel, resetNamespace };
}

"use client";

import { withBase } from "@/lib/base-path";

/** Клієнт Python-воркера (Pyodide). Один воркер на сторінку, у кожної пісочниці свій простір імен. */

export interface PyTable {
  kind: "table";
  columns: string[];
  rows: unknown[][];
  totalRows: number;
  shape: [number, number];
}
export interface PyScalar {
  kind: "scalar";
  value: unknown;
  text: string;
}
export interface PyRepr {
  kind: "repr";
  text: string;
  /** JSON-подання списків, словників, множин і масивів: за ним перевіряються завдання на «чистий» Python. */
  json?: unknown;
}
export type PyValue = PyTable | PyScalar | PyRepr;

export interface PyError {
  type: string;
  message: string;
  line: number | null;
  traceback: string;
  missingResult?: boolean;
}

export interface PyRunResult {
  stdout: string;
  value: PyValue | null;
  figures: string[];
  error: PyError | null;
  captured: PyValue | null;
  elapsedMs: number;
}

export interface PyProgress {
  label: string;
  loaded: number;
  total: number;
}

export class PyCancelled extends Error {
  constructor() {
    super("Виконання зупинено");
    this.name = "PyCancelled";
  }
}

interface Pending {
  resolve: (value: Record<string, unknown>) => void;
  reject: (reason: unknown) => void;
  onProgress?: (p: PyProgress) => void;
}

export interface PyRunOptions {
  datasets?: string[];
  /** Назва змінної, значення якої потрібно повернути повністю (для автоперевірки). */
  capture?: string;
  maxRows?: number;
  onProgress?: (p: PyProgress) => void;
}

class PythonEngine {
  private worker: Worker | null = null;
  private ready: Promise<void> | null = null;
  private nextId = 1;
  private pending = new Map<number, Pending>();

  private failAll(reason: unknown) {
    for (const p of this.pending.values()) p.reject(reason);
    this.pending.clear();
  }

  private ensureWorker() {
    if (this.ready) return this.ready;
    const worker = new Worker(withBase("/workers/python.worker.js"), { type: "module" });
    this.worker = worker;
    this.ready = new Promise<void>((resolve, reject) => {
      worker.onmessage = (event: MessageEvent) => {
        const msg = event.data as Record<string, unknown>;
        if (msg.ready) return resolve();
        const p = this.pending.get(msg.id as number);
        if (!p) return;
        if (msg.progress) return p.onProgress?.(msg.progress as PyProgress);
        this.pending.delete(msg.id as number);
        if (msg.fatal) p.reject(new Error(String(msg.fatal)));
        else p.resolve(msg);
      };
      worker.onerror = (e) => {
        const err = new Error(e.message || "Не вдалося запустити Python");
        reject(err);
        this.failAll(err);
        this.worker = null;
        this.ready = null;
      };
    });
    return this.ready;
  }

  private async send(message: Record<string, unknown>, onProgress?: (p: PyProgress) => void) {
    await this.ensureWorker();
    const id = this.nextId++;
    return new Promise<Record<string, unknown>>((resolve, reject) => {
      this.pending.set(id, { resolve, reject, onProgress });
      this.worker!.postMessage({ ...message, id });
    });
  }

  async run(sandboxId: string, code: string, options: PyRunOptions = {}): Promise<PyRunResult> {
    const msg = await this.send(
      { cmd: "run", sandboxId, code, datasets: options.datasets ?? [], capture: options.capture ?? null, maxRows: options.maxRows ?? 200 },
      options.onProgress,
    );
    return {
      stdout: (msg.stdout as string) ?? "",
      value: (msg.value as PyValue) ?? null,
      figures: (msg.figures as string[]) ?? [],
      error: (msg.error as PyError) ?? null,
      captured: (msg.captured as PyValue) ?? null,
      elapsedMs: msg.elapsedMs as number,
    };
  }

  async resetNamespace(sandboxId: string) {
    if (!this.worker) return;
    await this.send({ cmd: "reset", sandboxId });
  }

  /** Вбиває воркер: усі змінні всіх пісочниць сторінки зникнуть. */
  cancel() {
    this.worker?.terminate();
    this.worker = null;
    this.ready = null;
    this.failAll(new PyCancelled());
  }
}

let engine: PythonEngine | null = null;
export function getPythonEngine(): PythonEngine {
  return (engine ??= new PythonEngine());
}

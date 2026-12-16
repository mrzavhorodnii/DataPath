"use client";

import { withBase } from "@/lib/base-path";

/** Клієнт SQL-воркера: один воркер = одна база PostgreSQL (PGlite). */

export type DatasetName = "shopflow" | "toy" | "empty";

export type Cell = string | number | boolean | null | Cell[] | { [key: string]: Cell };

export interface SqlResultSet {
  columns: string[];
  rows: Cell[][];
  /** Скільки рядків повернув запит насправді (rows може бути обрізано). */
  totalRows: number;
  affectedRows?: number;
}

export interface SqlRunResult {
  results: SqlResultSet[];
  elapsedMs: number;
}

export interface Progress {
  label: string;
  loaded: number;
  total: number;
}

export class SqlError extends Error {
  code?: string;
  detail?: string;
  hint?: string;
  position?: number;
  constructor(init: { message: string; code?: string; detail?: string; hint?: string; position?: number }) {
    super(init.message);
    this.name = "SqlError";
    Object.assign(this, init);
  }
}

export class SqlCancelled extends Error {
  constructor() {
    super("Виконання зупинено");
    this.name = "SqlCancelled";
  }
}

interface Pending {
  resolve: (value: Record<string, unknown>) => void;
  reject: (reason: unknown) => void;
  onProgress?: (p: Progress) => void;
}

export interface RunOptions {
  maxRows?: number;
  onProgress?: (p: Progress) => void;
}

export class SqlEngine {
  private worker: Worker | null = null;
  private ready: Promise<void> | null = null;
  private nextId = 1;
  private pending = new Map<number, Pending>();
  tables: string[] = [];

  constructor(
    readonly dataset: DatasetName,
    readonly readOnly: boolean,
  ) {}

  private failAll(reason: unknown) {
    for (const p of this.pending.values()) p.reject(reason);
    this.pending.clear();
  }

  private send(message: Record<string, unknown>, onProgress?: (p: Progress) => void) {
    const id = this.nextId++;
    return new Promise<Record<string, unknown>>((resolve, reject) => {
      this.pending.set(id, { resolve, reject, onProgress });
      this.worker!.postMessage({ ...message, id });
    });
  }

  private start(onProgress?: (p: Progress) => void) {
    if (this.ready) return this.ready;
    const worker = new Worker(withBase("/workers/sql.worker.js"), { type: "module" });
    this.worker = worker;

    const workerReady = new Promise<void>((resolve, reject) => {
      worker.onmessage = (event: MessageEvent) => {
        const msg = event.data as Record<string, unknown>;
        if (msg.ready) return resolve();
        const p = this.pending.get(msg.id as number);
        if (!p) return;
        if (msg.progress) return p.onProgress?.(msg.progress as Progress);
        this.pending.delete(msg.id as number);
        if (msg.error) p.reject(new SqlError(msg.error as ConstructorParameters<typeof SqlError>[0]));
        else p.resolve(msg);
      };
      worker.onerror = (e) => {
        const err = new Error(e.message || "Не вдалося запустити SQL-рушій");
        reject(err);
        this.failAll(err);
        this.ready = null;
      };
    });

    this.ready = workerReady
      .then(() => this.send({ cmd: "init", dataset: this.dataset, readOnly: this.readOnly }, onProgress))
      .then((res) => {
        this.tables = res.tables as string[];
      })
      .catch((e) => {
        this.worker?.terminate();
        this.worker = null;
        this.ready = null;
        throw e;
      });
    return this.ready;
  }

  /** Виконує один або кілька SQL-операторів. */
  async run(sql: string, options: RunOptions = {}): Promise<SqlRunResult> {
    await this.start(options.onProgress);
    const res = await this.send({ cmd: "run", sql, maxRows: options.maxRows ?? 1000 }, options.onProgress);
    return { results: res.results as SqlResultSet[], elapsedMs: res.elapsedMs as number };
  }

  /** Перериває виконання: воркер знищується, база при наступному запуску створюється заново. */
  cancel() {
    this.worker?.terminate();
    this.worker = null;
    this.ready = null;
    this.failAll(new SqlCancelled());
  }

  dispose() {
    this.cancel();
  }
}

const shared = new Map<DatasetName, SqlEngine>();

/** Спільна база лише для читання: один екземпляр на сторінку, щоб дані завантажувались один раз. */
export function getSharedEngine(dataset: Exclude<DatasetName, "empty">): SqlEngine {
  let engine = shared.get(dataset);
  if (!engine) {
    engine = new SqlEngine(dataset, true);
    shared.set(dataset, engine);
  }
  return engine;
}

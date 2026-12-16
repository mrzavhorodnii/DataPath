/**
 * Модель віконних функцій PostgreSQL для візуалізатора. Логіка звіряється зі справжнім PostgreSQL у tests/viz-window.test.ts.
 */

export interface SalesRow {
  platform: "ios" | "android";
  day: number;
  amount: number;
}

/** 10 рядків із навмисними повтореннями сум (нічиї) — потрібні, щоб побачити різницю RANK / DENSE_RANK і ROWS / RANGE. */
export const SALES: SalesRow[] = [
  { platform: "ios", day: 1, amount: 100 },
  { platform: "ios", day: 2, amount: 100 },
  { platform: "ios", day: 3, amount: 250 },
  { platform: "ios", day: 4, amount: 180 },
  { platform: "ios", day: 5, amount: 180 },
  { platform: "android", day: 1, amount: 90 },
  { platform: "android", day: 2, amount: 200 },
  { platform: "android", day: 3, amount: 200 },
  { platform: "android", day: 4, amount: 50 },
  { platform: "android", day: 5, amount: 120 },
];

export type WindowFunction =
  | "ROW_NUMBER"
  | "RANK"
  | "DENSE_RANK"
  | "NTILE"
  | "LAG"
  | "LEAD"
  | "FIRST_VALUE"
  | "LAST_VALUE"
  | "SUM"
  | "AVG"
  | "COUNT"
  | "MIN"
  | "MAX";

export const FRAME_FUNCTIONS: WindowFunction[] = ["FIRST_VALUE", "LAST_VALUE", "SUM", "AVG", "COUNT", "MIN", "MAX"];
export const usesFrame = (f: WindowFunction) => FRAME_FUNCTIONS.includes(f);

export type BoundKind = "UNBOUNDED_PRECEDING" | "PRECEDING" | "CURRENT" | "FOLLOWING" | "UNBOUNDED_FOLLOWING";
export interface Bound {
  kind: BoundKind;
  n?: number;
}
export type FrameUnits = "ROWS" | "RANGE" | "GROUPS";
export interface Frame {
  units: FrameUnits;
  start: Bound;
  end: Bound;
}

export interface WindowConfig {
  fn: WindowFunction;
  partition: boolean;
  orderBy: "day" | "amount";
  desc: boolean;
  /** null — рамка за замовчуванням (RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW). */
  frame: Frame | null;
  ntile: number;
}

export const DEFAULT_FRAME: Frame = { units: "RANGE", start: { kind: "UNBOUNDED_PRECEDING" }, end: { kind: "CURRENT" } };

const BOUND_ORDER: Record<BoundKind, number> = { UNBOUNDED_PRECEDING: 0, PRECEDING: 1, CURRENT: 2, FOLLOWING: 3, UNBOUNDED_FOLLOWING: 4 };

/** PostgreSQL відхиляє рамки, у яких початок правіший за кінець за видом межі. */
export function frameError(frame: Frame): string | null {
  if (frame.start.kind === "UNBOUNDED_FOLLOWING") return "Рамка не може починатися з UNBOUNDED FOLLOWING.";
  if (frame.end.kind === "UNBOUNDED_PRECEDING") return "Рамка не може закінчуватися на UNBOUNDED PRECEDING.";
  if (BOUND_ORDER[frame.start.kind] > BOUND_ORDER[frame.end.kind]) return "Початок рамки не може бути правіше за її кінець.";
  return null;
}

export interface WindowResult {
  /** Індекси рядків SALES у порядку показу (за партиціями і ORDER BY). */
  order: number[];
  /** Номер партиції для кожного рядка (за індексом у SALES). */
  partitionOf: number[];
  value: (number | null)[];
  /** Індекси рядків SALES, що входять до рамки кожного рядка. */
  frameOf: number[][];
  error: string | null;
}

const key = (r: SalesRow, c: "day" | "amount") => (c === "day" ? r.day : r.amount);

export function boundLabel(b: Bound): string {
  switch (b.kind) {
    case "UNBOUNDED_PRECEDING":
      return "UNBOUNDED PRECEDING";
    case "UNBOUNDED_FOLLOWING":
      return "UNBOUNDED FOLLOWING";
    case "CURRENT":
      return "CURRENT ROW";
    case "PRECEDING":
      return `${b.n ?? 1} PRECEDING`;
    case "FOLLOWING":
      return `${b.n ?? 1} FOLLOWING`;
  }
}

export function computeWindow(rows: SalesRow[], cfg: WindowConfig): WindowResult {
  const n = rows.length;
  const frame = cfg.frame ?? DEFAULT_FRAME;
  const error = usesFrame(cfg.fn) ? frameError(frame) : null;

  const value: (number | null)[] = Array(n).fill(null);
  const frameOf: number[][] = Array.from({ length: n }, () => []);
  const partitionOf: number[] = Array(n).fill(0);
  const order: number[] = [];

  const partitions = cfg.partition ? [...new Set(rows.map((r) => r.platform))] : [null];
  partitions.forEach((p, pi) => {
    const idx = rows.map((_, i) => i).filter((i) => p === null || rows[i].platform === p);
    // Порядок усередині нічиїх — за початковою позицією рядка (у PostgreSQL він не гарантований).
    idx.sort((a, b) => {
      const d = key(rows[a], cfg.orderBy) - key(rows[b], cfg.orderBy);
      return (cfg.desc ? -d : d) || a - b;
    });
    idx.forEach((i) => ((partitionOf[i] = pi), order.push(i)));

    const keys = idx.map((i) => key(rows[i], cfg.orderBy));
    const amount = idx.map((i) => rows[i].amount);
    const size = idx.length;

    // Групи «рівних» (peers) за ключем сортування.
    const peerGroup: number[] = [];
    keys.forEach((k, j) => peerGroup.push(j > 0 && k === keys[j - 1] ? peerGroup[j - 1] : j > 0 ? peerGroup[j - 1] + 1 : 0));
    const firstPeer = (j: number) => keys.findIndex((_, t) => peerGroup[t] === peerGroup[j]);
    const lastPeer = (j: number) => size - 1 - [...keys].reverse().findIndex((_, t) => peerGroup[size - 1 - t] === peerGroup[j]);

    const frameBounds = (j: number): [number, number] => {
      const lo = (b: Bound): number => {
        switch (b.kind) {
          case "UNBOUNDED_PRECEDING":
            return 0;
          case "CURRENT":
            return frame.units === "ROWS" ? j : firstPeer(j);
          case "PRECEDING":
            if (frame.units === "ROWS") return j - (b.n ?? 1);
            if (frame.units === "GROUPS") {
              const g = peerGroup[j] - (b.n ?? 1);
              const f = peerGroup.findIndex((x) => x >= g);
              return f < 0 ? size : f;
            } else {
              const t = cfg.desc ? keys[j] + (b.n ?? 1) : keys[j] - (b.n ?? 1);
              const f = keys.findIndex((k) => (cfg.desc ? k <= t : k >= t));
              return f < 0 ? size : f;
            }
          case "FOLLOWING":
            if (frame.units === "ROWS") return j + (b.n ?? 1);
            if (frame.units === "GROUPS") {
              const g = peerGroup[j] + (b.n ?? 1);
              const f = peerGroup.findIndex((x) => x >= g);
              return f < 0 ? size : f;
            } else {
              const t = cfg.desc ? keys[j] - (b.n ?? 1) : keys[j] + (b.n ?? 1);
              const f = keys.findIndex((k) => (cfg.desc ? k <= t : k >= t));
              return f < 0 ? size : f;
            }
          default:
            return 0;
        }
      };
      const hi = (b: Bound): number => {
        switch (b.kind) {
          case "UNBOUNDED_FOLLOWING":
            return size - 1;
          case "CURRENT":
            return frame.units === "ROWS" ? j : lastPeer(j);
          case "PRECEDING":
            if (frame.units === "ROWS") return j - (b.n ?? 1);
            if (frame.units === "GROUPS") {
              const g = peerGroup[j] - (b.n ?? 1);
              let last = -1;
              peerGroup.forEach((x, t) => x <= g && (last = t));
              return last;
            } else {
              const t = cfg.desc ? keys[j] + (b.n ?? 1) : keys[j] - (b.n ?? 1);
              let last = -1;
              keys.forEach((k, tt) => (cfg.desc ? k >= t : k <= t) && (last = tt));
              return last;
            }
          case "FOLLOWING":
            if (frame.units === "ROWS") return j + (b.n ?? 1);
            if (frame.units === "GROUPS") {
              const g = peerGroup[j] + (b.n ?? 1);
              let last = -1;
              peerGroup.forEach((x, t) => x <= g && (last = t));
              return last;
            } else {
              const t = cfg.desc ? keys[j] - (b.n ?? 1) : keys[j] + (b.n ?? 1);
              let last = -1;
              keys.forEach((k, tt) => (cfg.desc ? k >= t : k <= t) && (last = tt));
              return last;
            }
          default:
            return size - 1;
        }
      };
      return [Math.max(0, lo(frame.start)), Math.min(size - 1, hi(frame.end))];
    };

    idx.forEach((rowIdx, j) => {
      let v: number | null = null;
      switch (cfg.fn) {
        case "ROW_NUMBER":
          v = j + 1;
          break;
        case "RANK":
          v = firstPeer(j) + 1;
          break;
        case "DENSE_RANK":
          v = peerGroup[j] + 1;
          break;
        case "NTILE": {
          const buckets = cfg.ntile;
          const base = Math.floor(size / buckets);
          const extra = size % buckets;
          let pos = j;
          let bucket = 1;
          for (let b = 0; b < buckets; b++) {
            const len = base + (b < extra ? 1 : 0);
            if (pos < len) {
              bucket = b + 1;
              break;
            }
            pos -= len;
          }
          v = bucket;
          break;
        }
        case "LAG":
          v = j > 0 ? amount[j - 1] : null;
          break;
        case "LEAD":
          v = j < size - 1 ? amount[j + 1] : null;
          break;
        default: {
          const [lo, hi] = frameBounds(j);
          const members: number[] = [];
          if (!error) for (let t = lo; t <= hi; t++) members.push(t);
          frameOf[rowIdx] = members.map((t) => idx[t]);
          const vals = members.map((t) => amount[t]);
          if (cfg.fn === "COUNT") v = vals.length;
          else if (vals.length === 0) v = null;
          else if (cfg.fn === "SUM") v = vals.reduce((a, b) => a + b, 0);
          else if (cfg.fn === "AVG") v = Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 1e6) / 1e6;
          else if (cfg.fn === "MIN") v = Math.min(...vals);
          else if (cfg.fn === "MAX") v = Math.max(...vals);
          else if (cfg.fn === "FIRST_VALUE") v = vals[0];
          else if (cfg.fn === "LAST_VALUE") v = vals[vals.length - 1];
        }
      }
      value[rowIdx] = error ? null : v;
    });
  });

  return { order, partitionOf, value, frameOf, error };
}

export function frameSql(frame: Frame): string {
  return `${frame.units} BETWEEN ${boundLabel(frame.start)} AND ${boundLabel(frame.end)}`;
}

export function windowExpression(cfg: WindowConfig): string {
  const args: Record<WindowFunction, string> = {
    ROW_NUMBER: "ROW_NUMBER()",
    RANK: "RANK()",
    DENSE_RANK: "DENSE_RANK()",
    NTILE: `NTILE(${cfg.ntile})`,
    LAG: "LAG(amount)",
    LEAD: "LEAD(amount)",
    FIRST_VALUE: "FIRST_VALUE(amount)",
    LAST_VALUE: "LAST_VALUE(amount)",
    SUM: "SUM(amount)",
    AVG: "AVG(amount)",
    COUNT: "COUNT(amount)",
    MIN: "MIN(amount)",
    MAX: "MAX(amount)",
  };
  const parts: string[] = [];
  if (cfg.partition) parts.push("PARTITION BY platform");
  parts.push(`ORDER BY ${cfg.orderBy}${cfg.desc ? " DESC" : ""}`);
  if (usesFrame(cfg.fn) && cfg.frame) parts.push(frameSql(cfg.frame));
  return `${args[cfg.fn]} OVER (${parts.join(" ")})`;
}

/** Повністю виконуваний запит з тими самими даними — для пісочниці й для звірки з PostgreSQL. */
export function windowSql(cfg: WindowConfig, rows: SalesRow[] = SALES): string {
  const values = rows.map((r) => `('${r.platform}', ${r.day}, ${r.amount})`).join(",\n  ");
  return `WITH daily_sales(platform, day, amount) AS (\n  VALUES\n  ${values}\n)\nSELECT platform, day, amount,\n       ${windowExpression(cfg)} AS result\nFROM daily_sales\nORDER BY ${cfg.partition ? "platform, " : ""}${cfg.orderBy}${cfg.desc ? " DESC" : ""}, day;`;
}

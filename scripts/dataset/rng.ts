/** Детермінований генератор випадкових чисел і допоміжні розподіли. */

export type Rng = () => number;

export const SEED = 20260101;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Окремий незалежний потік випадкових чисел для (потоку, id). */
export function streamRng(stream: number, id: number): Rng {
  return mulberry32((SEED ^ Math.imul(stream + 1, 0x9e3779b1) ^ Math.imul(id + 1, 0x85ebca6b)) >>> 0);
}

export function normal(r: Rng): number {
  const u = Math.max(r(), 1e-12);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r());
}

export const lognormal = (r: Rng, median: number, sigma: number) => median * Math.exp(sigma * normal(r));
export const expo = (r: Rng, mean: number) => -mean * Math.log(1 - r());
export const uniform = (r: Rng, lo: number, hi: number) => lo + (hi - lo) * r();
export const int = (r: Rng, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));

export function poisson(r: Rng, lambda: number): number {
  if (lambda <= 0) return 0;
  if (lambda > 30) return Math.max(0, Math.round(lambda + Math.sqrt(lambda) * normal(r)));
  const limit = Math.exp(-lambda);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= r();
  } while (p > limit);
  return k - 1;
}

/** Вибір елемента з вагами. */
export function pick<T>(r: Rng, items: readonly T[], weights: readonly number[]): T {
  let total = 0;
  for (const w of weights) total += w;
  let x = r() * total;
  for (let i = 0; i < items.length; i++) {
    x -= weights[i];
    if (x < 0) return items[i];
  }
  return items[items.length - 1];
}

export const choice = <T>(r: Rng, items: readonly T[]): T => items[Math.floor(r() * items.length)];

/** Бінарний пошук за накопиченими вагами. */
export function cumulativeSampler(weights: readonly number[]) {
  const cum: number[] = [];
  let total = 0;
  for (const w of weights) {
    total += w;
    cum.push(total);
  }
  return (r: Rng): number => {
    const x = r() * total;
    let lo = 0;
    let hi = cum.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] > x) hi = mid;
      else lo = mid + 1;
    }
    return lo;
  };
}

export function shuffle<T>(r: Rng, items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export const round2 = (x: number) => Math.round(x * 100) / 100;

/* ---------- Час (усе в UTC-мілісекундах, але трактується як київський «настінний» час) ---------- */

export const DAY = 86_400_000;
export const START = Date.UTC(2024, 0, 1);
export const DAYS = 731; // 2024 (високосний) + 2025
export const END = START + DAYS * DAY - 1000;
export const EVENTS_START = Date.UTC(2025, 6, 1);

export const floorDay = (ms: number) => Math.floor(ms / DAY) * DAY;
export const fmtTs = (ms: number) => new Date(ms).toISOString().slice(0, 19).replace("T", " ");
export const fmtDate = (ms: number) => new Date(ms).toISOString().slice(0, 10);

const HOUR_WEIGHTS = [0.5, 0.3, 0.2, 0.2, 0.3, 0.6, 1.2, 2.2, 3.2, 3.8, 4.2, 4.6, 5.2, 5.0, 4.6, 4.4, 4.6, 5.0, 5.8, 6.6, 7.0, 6.4, 4.2, 1.8];

/** Час доби в мілісекундах від півночі, з піками в обід і ввечері. */
export function timeOfDay(r: Rng): number {
  const hour = pick(r, HOUR_WEIGHTS.map((_, i) => i), HOUR_WEIGHTS);
  return hour * 3_600_000 + Math.floor(r() * 3600) * 1000;
}

const MONTH_MULT = [0.9, 0.9, 1.0, 1.0, 1.0, 0.95, 0.85, 0.85, 1.0, 1.05, 1.3, 1.5];
export const MAX_SEASON = 1.5 * 1.7;

/** Сезонний множник: зимовий пік, «чорна п’ятниця» наприкінці листопада. */
export function seasonMult(ms: number): number {
  const d = new Date(ms);
  const m = d.getUTCMonth();
  let x = MONTH_MULT[m];
  if (m === 10 && d.getUTCDate() >= 24) x *= 1.7;
  return x;
}

/** Додає місяці до дати (у мс), не виходячи за кінець місяця. */
export function addMonths(ms: number, months: number): number {
  const d = new Date(ms);
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  return Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), Math.min(d.getUTCDate(), lastDay));
}

/* ---------- CSV ---------- */

export type Cell = string | number | boolean | null | undefined;

export function csvLine(cells: Cell[]): string {
  return cells
    .map((c) => {
      if (c === null || c === undefined) return "";
      const s = String(c);
      return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    })
    .join(",");
}

/**
 * Модель статистичних агрегатів PostgreSQL для візуалізатора уроку «Статистичні агрегати».
 * Чиста логіка без UI. Формули повторюють PostgreSQL (percentile_cont, percentile_disc, mode, stddev, corr, regr_*),
 * збіг перевіряє tests/viz-stat-agg.test.ts на справжньому PostgreSQL (PGlite).
 */
import { makeRng, randn } from "@/lib/stats/core";

const sorted = (xs: number[]) => [...xs].sort((a, b) => a - b);

export function mean(xs: number[]): number {
  return xs.reduce((s, x) => s + x, 0) / xs.length;
}

/** Позиція перцентиля у відсортованому списку (від нуля): p · (n − 1). Між сусідами — лінійна інтерполяція. */
export function contPosition(n: number, p: number): number {
  return p * (n - 1);
}

/** percentile_cont(p) WITHIN GROUP (ORDER BY x). */
export function percentileCont(xs: number[], p: number): number {
  const s = sorted(xs);
  const pos = contPosition(s.length, p);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return s[lo] + (pos - lo) * (s[hi] - s[lo]);
}

/** Індекс (від нуля) значення, яке поверне percentile_disc(p): перше, на якому частка рядків досягає p. */
export function discIndex(n: number, p: number): number {
  return Math.max(0, Math.ceil(p * n) - 1);
}

/** percentile_disc(p) WITHIN GROUP (ORDER BY x). */
export function percentileDisc(xs: number[], p: number): number {
  const s = sorted(xs);
  return s[discIndex(s.length, p)];
}

export const median = (xs: number[]) => percentileCont(xs, 0.5);

/** mode() WITHIN GROUP (ORDER BY x): найчастіше значення, при однаковій частоті — перше за сортуванням. */
export function mode<T extends string | number>(xs: T[]): T {
  const counts = new Map<T, number>();
  for (const x of xs) counts.set(x, (counts.get(x) ?? 0) + 1);
  const keys = [...counts.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return keys.reduce((best, k) => (counts.get(k)! > counts.get(best)! ? k : best), keys[0]);
}

/** variance(x) = var_samp: сума квадратів відхилень, поділена на n − 1. */
export function varSamp(xs: number[]): number {
  const m = mean(xs);
  return xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1);
}

/** stddev(x) = stddev_samp. */
export const stddev = (xs: number[]) => Math.sqrt(varSamp(xs));

/** corr(y, x): коефіцієнт кореляції Пірсона. Якщо в одного зі стовпців немає розкиду — NULL. */
export function corr(ys: number[], xs: number[]): number | null {
  const mx = mean(xs);
  const my = mean(ys);
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < xs.length; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my);
    sxx += (xs[i] - mx) ** 2;
    syy += (ys[i] - my) ** 2;
  }
  return sxx === 0 || syy === 0 ? null : sxy / Math.sqrt(sxx * syy);
}

/** regr_slope(y, x) і regr_intercept(y, x): пряма y = slope · x + intercept за методом найменших квадратів. */
export function regression(ys: number[], xs: number[]): { slope: number; intercept: number } {
  const mx = mean(xs);
  const my = mean(ys);
  let sxy = 0;
  let sxx = 0;
  for (let i = 0; i < xs.length; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my);
    sxx += (xs[i] - mx) ** 2;
  }
  const slope = sxy / sxx;
  return { slope, intercept: my - slope * mx };
}

/** Усе для «ящика з вусами»: квартилі, міжквартильний розмах, межі Тьюкі та викиди. */
export function boxStats(xs: number[]) {
  const q1 = percentileCont(xs, 0.25);
  const med = percentileCont(xs, 0.5);
  const q3 = percentileCont(xs, 0.75);
  const iqr = q3 - q1;
  const lowFence = q1 - 1.5 * iqr;
  const highFence = q3 + 1.5 * iqr;
  const inside = xs.filter((x) => x >= lowFence && x <= highFence);
  return {
    q1,
    median: med,
    q3,
    iqr,
    lowFence,
    highFence,
    whiskerLow: Math.min(...inside),
    whiskerHigh: Math.max(...inside),
    outliers: xs.filter((x) => x < lowFence || x > highFence),
  };
}

/* ---------- Дані для візуалізатора ---------- */

/** Зарплати невеликої команди, тис. ₴. Остання — директор, її пересуває повзунок. */
export const TEAM_SALARIES = [95, 110, 120, 135, 150, 165, 180, 200];

/** Час доставки десяти замовлень, години (уже за зростанням). */
export const DELIVERY_HOURS = [18, 22, 26, 30, 31, 35, 40, 48, 72, 120];

/** Відхилення п’яти денних чеків від середнього 100 ₴; повзунок «розкид» їх розтягує. */
export const SPREAD_BASE = [-12, -5, 0, 4, 13];

export type ShapeKind = "symmetric" | "skewed" | "outliers";

/** 200 значень заданої форми (детерміновано): симетричне, з хвостом праворуч і з викидами. */
export function shapeSample(kind: ShapeKind): number[] {
  const rng = makeRng(kind === "symmetric" ? 11 : kind === "skewed" ? 23 : 37);
  const out: number[] = [];
  for (let i = 0; i < 200; i++) {
    const z = randn(rng);
    if (kind === "symmetric") out.push(50 + 10 * z);
    else if (kind === "skewed") out.push(5 + Math.exp(3.1 + 0.8 * z));
    else out.push(45 + 7 * z);
  }
  if (kind === "outliers") out.splice(0, 4, 118, 126, 135, 142);
  return out.map((v) => Math.max(0, Math.round(v * 10) / 10));
}

export type CorrPreset = "linear" | "curve" | "outlier";

/**
 * 40 точок для діаграми розсіювання. linear — лінійний зв’язок із силою `strength` від −1 до 1;
 * curve — «дзвін»: зв’язок сильний, але не лінійний; outlier — хмара без зв’язку й одна віддалена точка.
 */
export function corrSample(preset: CorrPreset, strength = 0.8): { x: number[]; y: number[] } {
  const rng = makeRng(preset === "linear" ? 5 : preset === "curve" ? 9 : 17);
  const x: number[] = [];
  const y: number[] = [];
  for (let i = 0; i < 40; i++) {
    // Точки «дзвону» йдуть рівномірно, щоб обидві його половини були однаковими.
    const xi = preset === "curve" ? 5 + (90 * i) / 39 : 5 + rng() * 90;
    const noise = randn(rng);
    let yi: number;
    if (preset === "linear") {
      const zx = (xi - 50) / 26;
      yi = 50 + 18 * (strength * zx + Math.sqrt(Math.max(0, 1 - strength ** 2)) * noise);
    } else if (preset === "curve") {
      yi = 90 - ((xi - 50) / 5.5) ** 2 + 4 * noise;
    } else {
      yi = 40 + 8 * noise;
    }
    x.push(Math.round(xi * 10) / 10);
    y.push(Math.round(yi * 10) / 10);
  }
  if (preset === "outlier") {
    x.push(190);
    y.push(150);
  }
  return { x, y };
}

/** Статистичні функції для візуалізаторів: розподіли, z-тест, розмір вибірки. Без залежностей. */

// ---------- спеціальні функції ----------

const LANCZOS = [
  0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905,
  -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
];

/** ln Γ(x) за Ланцошем. */
export function lgamma(x: number): number {
  if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lgamma(1 - x);
  x -= 1;
  let a = LANCZOS[0];
  const t = x + 7.5;
  for (let i = 1; i < 9; i++) a += LANCZOS[i] / (x + i);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}

/** Регуляризована неповна гамма-функція P(a, x). */
export function gammaP(a: number, x: number): number {
  if (x <= 0) return 0;
  if (x < a + 1) {
    let sum = 1 / a;
    let term = sum;
    for (let n = 1; n < 500; n++) {
      term *= x / (a + n);
      sum += term;
      if (Math.abs(term) < Math.abs(sum) * 1e-16) break;
    }
    return sum * Math.exp(-x + a * Math.log(x) - lgamma(a));
  }
  // неперервний дріб (метод Лентца) для Q(a, x)
  const tiny = 1e-300;
  let b = x + 1 - a;
  let c = 1 / tiny;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i < 500; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < tiny) d = tiny;
    c = b + an / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const delta = d * c;
    h *= delta;
    if (Math.abs(delta - 1) < 1e-16) break;
  }
  return 1 - Math.exp(-x + a * Math.log(x) - lgamma(a)) * h;
}

export function erf(x: number): number {
  return x >= 0 ? gammaP(0.5, x * x) : -gammaP(0.5, x * x);
}

/** Функція розподілу стандартного нормального закону Φ(x). */
export function normCdf(x: number): number {
  if (x < -8) return 0;
  if (x > 8) return 1;
  return x >= 0 ? 0.5 * (1 + gammaP(0.5, (x * x) / 2)) : 0.5 * (1 - gammaP(0.5, (x * x) / 2));
}

/** Хвіст 1 − Φ(x) без втрати точності для великих x. */
export function normSf(x: number): number {
  return normCdf(-x);
}

export function normPdf(x: number, mu = 0, sigma = 1): number {
  const z = (x - mu) / sigma;
  return Math.exp(-0.5 * z * z) / (sigma * Math.sqrt(2 * Math.PI));
}

const A = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
const B = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
const C = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
const D = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];

/** Квантиль стандартного нормального закону (аналог scipy.stats.norm.ppf). */
export function normInv(p: number): number {
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  let x: number;
  if (p < 0.02425) {
    const q = Math.sqrt(-2 * Math.log(p));
    x = (((((C[0] * q + C[1]) * q + C[2]) * q + C[3]) * q + C[4]) * q + C[5]) / ((((D[0] * q + D[1]) * q + D[2]) * q + D[3]) * q + 1);
  } else if (p > 1 - 0.02425) {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    x = -(((((C[0] * q + C[1]) * q + C[2]) * q + C[3]) * q + C[4]) * q + C[5]) / ((((D[0] * q + D[1]) * q + D[2]) * q + D[3]) * q + 1);
  } else {
    const q = p - 0.5;
    const r = q * q;
    x = ((((((A[0] * r + A[1]) * r + A[2]) * r + A[3]) * r + A[4]) * r + A[5]) * q) / (((((B[0] * r + B[1]) * r + B[2]) * r + B[3]) * r + B[4]) * r + 1);
  }
  // два кроки методу Ньютона за точною Φ
  for (let i = 0; i < 2; i++) {
    const e = normCdf(x) - p;
    x -= e / normPdf(x);
  }
  return x;
}

// ---------- розподіли ----------

export function logChoose(n: number, k: number): number {
  return lgamma(n + 1) - lgamma(k + 1) - lgamma(n - k + 1);
}

export function binomPmf(k: number, n: number, p: number): number {
  if (k < 0 || k > n) return 0;
  if (p <= 0) return k === 0 ? 1 : 0;
  if (p >= 1) return k === n ? 1 : 0;
  return Math.exp(logChoose(n, k) + k * Math.log(p) + (n - k) * Math.log(1 - p));
}

export function poissonPmf(k: number, lambda: number): number {
  if (k < 0) return 0;
  return Math.exp(k * Math.log(lambda) - lambda - lgamma(k + 1));
}

export function expPdf(x: number, lambda: number): number {
  return x < 0 ? 0 : lambda * Math.exp(-lambda * x);
}

export function lognormPdf(x: number, mu: number, sigma: number): number {
  if (x <= 0) return 0;
  const z = (Math.log(x) - mu) / sigma;
  return Math.exp(-0.5 * z * z) / (x * sigma * Math.sqrt(2 * Math.PI));
}

/** Функція розподілу χ² з одним ступенем свободи: P(X ≤ x). */
export function chi2Cdf(x: number, df: number): number {
  return x <= 0 ? 0 : gammaP(df / 2, x / 2);
}

export function chi2Sf(x: number, df: number): number {
  return 1 - chi2Cdf(x, df);
}

// ---------- генератор випадкових чисел ----------

export type Rng = () => number;

/** Детермінований генератор (mulberry32): однакове зерно — однакова симуляція. */
export function makeRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randn(rng: Rng): number {
  let u = 0;
  while (u === 0) u = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}

export function randExp(rng: Rng, lambda: number): number {
  let u = 0;
  while (u === 0) u = rng();
  return -Math.log(u) / lambda;
}

export function randBinomial(rng: Rng, n: number, p: number): number {
  if (n > 200) {
    const k = Math.round(n * p + Math.sqrt(n * p * (1 - p)) * randn(rng));
    return Math.min(n, Math.max(0, k));
  }
  let k = 0;
  for (let i = 0; i < n; i++) if (rng() < p) k++;
  return k;
}

// ---------- A/B-тест ----------

export interface ZTest {
  pA: number;
  pB: number;
  /** Абсолютна різниця pB − pA. */
  diff: number;
  /** Відносний приріст (pB − pA) / pA. */
  lift: number;
  z: number;
  /** Двосторонній p-value. */
  p: number;
  /** Довірчий інтервал різниці (без об’єднання часток). */
  ci: [number, number];
}

/** z-тест для двох часток: ті самі формули, що в уроках із SQL і Pandas. */
export function zTestProportions(nA: number, xA: number, nB: number, xB: number, alpha = 0.05): ZTest {
  const pA = xA / nA;
  const pB = xB / nB;
  const pool = (xA + xB) / (nA + nB);
  const seTest = Math.sqrt(pool * (1 - pool) * (1 / nA + 1 / nB));
  const z = seTest === 0 ? 0 : (pB - pA) / seTest;
  const seCi = Math.sqrt((pA * (1 - pA)) / nA + (pB * (1 - pB)) / nB);
  const zc = normInv(1 - alpha / 2);
  const diff = pB - pA;
  return { pA, pB, diff, lift: pA === 0 ? NaN : diff / pA, z, p: 2 * normSf(Math.abs(z)), ci: [diff - zc * seCi, diff + zc * seCi] };
}

/** Розмір вибірки на групу для різниці часток p1 і p2 (двосторонній тест, рівні групи). */
export function sampleSizePerGroup(p1: number, p2: number, alpha = 0.05, power = 0.8): number {
  const za = normInv(1 - alpha / 2);
  const zb = normInv(power);
  const pbar = (p1 + p2) / 2;
  const num = za * Math.sqrt(2 * pbar * (1 - pbar)) + zb * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2));
  return Math.ceil((num * num) / ((p2 - p1) * (p2 - p1)));
}

/** Потужність тесту при n спостереженнях у групі. */
export function powerForN(n: number, p1: number, p2: number, alpha = 0.05): number {
  const za = normInv(1 - alpha / 2);
  const pbar = (p1 + p2) / 2;
  const se0 = Math.sqrt(2 * pbar * (1 - pbar) / n);
  const se1 = Math.sqrt((p1 * (1 - p1) + p2 * (1 - p2)) / n);
  return normCdf((Math.abs(p2 - p1) - za * se0) / se1);
}

/** Критерій SRM: χ² для кількості спостережень у групах відносно очікуваних часток. */
export function srmTest(counts: number[], shares?: number[]): { chi2: number; p: number } {
  const total = counts.reduce((a, b) => a + b, 0);
  const exp = (shares ?? counts.map(() => 1 / counts.length)).map((s) => s * total);
  const chi2 = counts.reduce((acc, c, i) => acc + ((c - exp[i]) * (c - exp[i])) / exp[i], 0);
  return { chi2, p: chi2Sf(chi2, counts.length - 1) };
}

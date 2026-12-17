/**
 * Автоперевірка: порівняння результату користувача з еталоном.
 * Використовується для SQL (набори рядків) і Pandas (таблиці), тому не залежить від жодного з рушіїв.
 */

export type Value = unknown;

export interface Table {
  columns: string[];
  rows: Value[][];
}

export interface CompareOptions {
  /** Чи важливий порядок рядків (ORDER BY). За замовчуванням — ні. */
  ordered?: boolean;
  /** Чи порівнювати назви стовпців. Для SQL за замовчуванням ні, для Pandas — так. */
  checkColumnNames?: boolean;
  /** Відносна похибка для чисел. */
  tolerance?: number;
  /** Реальна кількість рядків у результаті користувача, якщо rows обрізано. */
  gotTotalRows?: number;
  expectedTotalRows?: number;
}

export interface CompareResult {
  ok: boolean;
  /** Що не так — українською, без розкриття еталонних значень. */
  reason?: string;
}

const NUMERIC = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;

/** Приводить значення до вигляду, придатного для порівняння. */
export function normalizeValue(v: Value): Value {
  if (v === null || v === undefined) return null;
  if (typeof v === "number") return Number.isNaN(v) ? null : v;
  if (typeof v === "bigint") return Number(v);
  if (typeof v === "string") {
    const trimmed = v.trim();
    // Числа з PostgreSQL (numeric) приходять рядком (зокрема з 20+ знаками після крапки): порівнюємо як числа.
    // Довгі цілі рядки (18+ цифр без крапки, як-от ідентифікатори) лишаємо рядками, щоб не втратити точність.
    if (trimmed !== "" && NUMERIC.test(trimmed) && (trimmed.length < 18 || trimmed.includes("."))) return Number(trimmed);
    return v;
  }
  if (Array.isArray(v)) return v.map(normalizeValue);
  if (typeof v === "object") {
    return Object.fromEntries(
      Object.entries(v as Record<string, Value>)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, x]) => [k, normalizeValue(x)]),
    );
  }
  return v;
}

function valueKey(v: Value): string {
  const n = normalizeValue(v);
  if (n === null) return "∅";
  if (typeof n === "number") return `n:${Math.round(n * 1e6) / 1e6}`;
  if (typeof n === "string") return `s:${n}`;
  return `j:${JSON.stringify(n)}`;
}

const rowKey = (row: Value[]) => row.map(valueKey).join("\u0001");

function valuesEqual(a: Value, b: Value, tolerance: number): boolean {
  const x = normalizeValue(a);
  const y = normalizeValue(b);
  if (typeof x === "number" && typeof y === "number") {
    return Math.abs(x - y) <= Math.max(1e-9, tolerance * Math.max(Math.abs(x), Math.abs(y)));
  }
  return JSON.stringify(x) === JSON.stringify(y);
}

const rowsEqual = (a: Value[], b: Value[], tolerance: number) => a.length === b.length && a.every((v, i) => valuesEqual(v, b[i], tolerance));

export function compareTables(got: Table, expected: Table, options: CompareOptions = {}): CompareResult {
  const { ordered = false, checkColumnNames = false, tolerance = 1e-6 } = options;

  if (got.columns.length !== expected.columns.length) {
    return {
      ok: false,
      reason: `Не збігається кількість стовпців: у вашому результаті ${got.columns.length}, а потрібно ${expected.columns.length}.`,
    };
  }

  if (checkColumnNames) {
    const wrong = got.columns.findIndex((c, i) => c.toLowerCase() !== expected.columns[i].toLowerCase());
    if (wrong >= 0) {
      return { ok: false, reason: `Назва стовпця ${wrong + 1} не збігається: у вас «${got.columns[wrong]}». Перевірте назви й порядок стовпців: у SQL імена задаються через AS, у Pandas — через rename() або name=.` };
    }
  }

  const gotTotal = options.gotTotalRows ?? got.rows.length;
  const expectedTotal = options.expectedTotalRows ?? expected.rows.length;
  if (gotTotal !== expectedTotal) {
    const hint = gotTotal > expectedTotal ? "Зайві рядки: перевірте умови WHERE і JOIN." : "Бракує рядків: можливо, фільтр занадто суворий або втратилися рядки при JOIN.";
    return { ok: false, reason: `Не збігається кількість рядків: у вашому результаті ${gotTotal}, а потрібно ${expectedTotal}. ${hint}` };
  }
  if (got.rows.length < gotTotal || expected.rows.length < expectedTotal) {
    return { ok: false, reason: "Результат завеликий для автоперевірки. Уточніть запит: додайте агрегацію або LIMIT." };
  }

  let a = got.rows;
  let b = expected.rows;
  if (!ordered) {
    a = [...a].sort((x, y) => rowKey(x).localeCompare(rowKey(y)));
    b = [...b].sort((x, y) => rowKey(x).localeCompare(rowKey(y)));
  }
  for (let i = 0; i < a.length; i++) {
    if (!rowsEqual(a[i], b[i], tolerance)) {
      const col = a[i].findIndex((v, j) => !valuesEqual(v, b[i][j], tolerance));
      const where = ordered ? `у рядку ${i + 1}, стовпці «${got.columns[col]}»` : `у стовпці «${got.columns[col]}»`;
      return {
        ok: false,
        reason: ordered
          ? `Значення не збіглися ${where}. Перевірте обчислення й порядок рядків (ORDER BY).`
          : `Рядки збігаються за кількістю, але значення відрізняються ${where}. Перевірте обчислення, округлення й умови.`,
      };
    }
  }
  return { ok: true };
}

/**
 * Порівняння довільних значень (списки, словники, числа, рядки) для завдань на «чистий» Python.
 * Числа порівнюються з допуском, ключі словників — без урахування порядку, списки — з урахуванням.
 */
export function compareValues(got: Value, expected: Value, tolerance = 1e-6): CompareResult {
  const same = (a: Value, b: Value): boolean => {
    if (a === null || a === undefined) return b === null || b === undefined;
    if (typeof a === "number" && typeof b === "number") return Math.abs(a - b) <= Math.max(1e-9, tolerance * Math.max(Math.abs(a), Math.abs(b)));
    if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => same(x, b[i]));
    if (typeof a === "object") {
      if (typeof b !== "object" || b === null || Array.isArray(b)) return false;
      const ka = Object.keys(a as object);
      const kb = Object.keys(b as object);
      return ka.length === kb.length && ka.every((k) => k in (b as object) && same((a as Record<string, Value>)[k], (b as Record<string, Value>)[k]));
    }
    return a === b;
  };
  if (same(got, expected)) return { ok: true };
  const kind = (v: Value) => (Array.isArray(v) ? "список" : v !== null && typeof v === "object" ? "словник" : typeof v === "number" ? "число" : typeof v === "string" ? "рядок" : typeof v === "boolean" ? "логічне значення" : "значення");
  if (kind(got) !== kind(expected)) return { ok: false, reason: `Очікувався результат типу «${kind(expected)}», а отримано «${kind(got)}».` };
  if (Array.isArray(got) && Array.isArray(expected) && got.length !== expected.length) {
    return { ok: false, reason: `У відповіді ${got.length} елементів, а очікувалося інша кількість.` };
  }
  if (got !== null && typeof got === "object" && !Array.isArray(got) && expected !== null && typeof expected === "object") {
    const missing = Object.keys(expected as object).filter((k) => !(k in (got as object)));
    if (missing.length) return { ok: false, reason: "У словнику бракує деяких ключів або значення відрізняються від очікуваних." };
  }
  return { ok: false, reason: "Результат не збігся з еталоном." };
}

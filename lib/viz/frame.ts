/**
 * Модель операцій над таблицями для візуалізатора DataFrame: merge, concat, groupby, pivot, melt, stack/unstack.
 * Чиста логіка без UI. Результати звіряються зі справжнім Pandas у `bun run verify:exercises --python`
 * (див. `frameCases`), тому порядок рядків і стовпців тут повторює Pandas.
 */

export type Cell = string | number | null;

export interface Frame {
  columns: string[];
  rows: Cell[][];
}

/** Звідки взявся рядок результату: індекси рядків вихідних таблиць. */
export interface RowOrigin {
  a: number[];
  b: number[];
  /** Для merge з indicator=True. */
  merge?: "both" | "left_only" | "right_only";
}

export interface OpResult extends Frame {
  origins: RowOrigin[];
}

export type How = "inner" | "left" | "right" | "outer";
export type AggName = "sum" | "mean" | "count" | "min" | "max" | "nunique";

export const HOWS: How[] = ["inner", "left", "right", "outer"];
export const AGGS: AggName[] = ["sum", "mean", "count", "min", "max", "nunique"];

// ──────────────────────────────── навчальні дані ────────────────────────────────

export const ORDERS: Frame = {
  columns: ["order_id", "customer_id", "amount"],
  rows: [
    [101, 1, 500],
    [102, 2, 300],
    [103, 2, 250],
    [104, 4, 700],
    [105, 5, 120],
  ],
};

export const CUSTOMERS: Frame = {
  columns: ["customer_id", "name"],
  rows: [
    [1, "Анна"],
    [2, "Борис"],
    [3, "Віра"],
    [4, "Гліб"],
  ],
};

/** Ті самі клієнти, але в Бориса два записи: «вибух» рядків при дублях у ключі. */
export const CUSTOMERS_DUP: Frame = {
  columns: ["customer_id", "name"],
  rows: [
    [1, "Анна"],
    [2, "Борис"],
    [2, "Борис (2)"],
    [3, "Віра"],
    [4, "Гліб"],
  ],
};

export const SALES_Q1: Frame = {
  columns: ["city", "sales"],
  rows: [
    ["Київ", 120],
    ["Харків", 80],
    ["Берлін", 60],
  ],
};

export const SALES_Q2: Frame = {
  columns: ["city", "sales", "returns"],
  rows: [
    ["Київ", 140, 5],
    ["Варшава", 90, 2],
  ],
};

export const SALES_LEFT: Frame = {
  columns: ["city", "sales"],
  rows: [
    ["Київ", 120],
    ["Харків", 80],
    ["Берлін", 60],
  ],
};

export const SALES_RIGHT: Frame = {
  columns: ["plan", "visits"],
  rows: [
    [150, 1000],
    [90, 700],
  ],
};

export const LONG_SALES: Frame = {
  columns: ["region", "channel", "revenue"],
  rows: [
    ["Північ", "email", 40],
    ["Північ", "ads", 100],
    ["Південь", "email", 30],
    ["Південь", "ads", 70],
    ["Південь", "ads", 50],
    ["Захід", "email", 20],
  ],
};

export const WIDE_SALES: Frame = {
  columns: ["region", "2025-01", "2025-02", "2025-03"],
  rows: [
    ["Північ", 10, 12, 15],
    ["Південь", 8, 9, 14],
    ["Захід", 5, 7, 6],
  ],
};

export const LONG_BY_MONTH: Frame = {
  columns: ["region", "month", "value"],
  rows: [
    ["Північ", "2025-01", 10],
    ["Північ", "2025-02", 12],
    ["Північ", "2025-03", 15],
    ["Південь", "2025-01", 8],
    ["Південь", "2025-02", 9],
    ["Південь", "2025-03", 14],
    ["Захід", "2025-01", 5],
    ["Захід", "2025-02", 7],
    ["Захід", "2025-03", 6],
  ],
};

// ──────────────────────────────── допоміжне ────────────────────────────────

const colIndex = (f: Frame, name: string) => {
  const i = f.columns.indexOf(name);
  if (i < 0) throw new Error(`Немає стовпця «${name}»`);
  return i;
};

/** Порядок ключів як у Python: числа за значенням, рядки за кодами символів. */
export function compareKeys(a: Cell, b: Cell): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a) < String(b) ? -1 : 1;
}

export function aggregate(agg: AggName, values: Cell[]): Cell {
  const present = values.filter((v): v is number | string => v !== null);
  if (agg === "count") return present.length;
  if (agg === "nunique") return new Set(present).size;
  if (!present.length) return null;
  const nums = present as number[];
  switch (agg) {
    case "sum":
      return nums.reduce((s, x) => s + x, 0);
    case "mean":
      return nums.reduce((s, x) => s + x, 0) / nums.length;
    case "min":
      return nums.reduce((m, x) => (x < m ? x : m));
    case "max":
      return nums.reduce((m, x) => (x > m ? x : m));
  }
}

// ──────────────────────────────── merge ────────────────────────────────

/** `left.merge(right, on=on, how=how, indicator=True)` */
export function mergeFrames(left: Frame, right: Frame, on: string, how: How): OpResult {
  const li = colIndex(left, on);
  const ri = colIndex(right, on);
  const pairs: { i: number | null; j: number | null }[] = [];
  const matchesFor = (key: Cell, side: Frame, idx: number) => side.rows.map((r, n) => (r[idx] === key && key !== null ? n : -1)).filter((n) => n >= 0);

  if (how === "right") {
    right.rows.forEach((row, j) => {
      const ms = matchesFor(row[ri], left, li);
      if (ms.length) ms.forEach((i) => pairs.push({ i, j }));
      else pairs.push({ i: null, j });
    });
  } else {
    left.rows.forEach((row, i) => {
      const ms = matchesFor(row[li], right, ri);
      if (ms.length) ms.forEach((j) => pairs.push({ i, j }));
      else if (how !== "inner") pairs.push({ i, j: null });
    });
    if (how === "outer") {
      right.rows.forEach((row, j) => {
        if (!matchesFor(row[ri], left, li).length) pairs.push({ i: null, j });
      });
      // Pandas при how="outer" сортує результат за ключем (стабільно).
      const keyOf = (p: { i: number | null; j: number | null }) => (p.i !== null ? left.rows[p.i][li] : right.rows[p.j!][ri]);
      pairs.sort((x, y) => compareKeys(keyOf(x), keyOf(y)));
    }
  }

  const rightRest = right.columns.map((c, n) => ({ c, n })).filter((x) => x.n !== ri);
  const columns = [...left.columns, ...rightRest.map((x) => x.c), "_merge"];
  const rows: Cell[][] = [];
  const origins: RowOrigin[] = [];
  for (const { i, j } of pairs) {
    const row: Cell[] = left.columns.map((_, n) => {
      if (i !== null) return left.rows[i][n];
      return n === li ? right.rows[j!][ri] : null;
    });
    rightRest.forEach((x) => row.push(j !== null ? right.rows[j][x.n] : null));
    const merge = i !== null && j !== null ? "both" : i !== null ? "left_only" : "right_only";
    row.push(merge);
    rows.push(row);
    origins.push({ a: i !== null ? [i] : [], b: j !== null ? [j] : [], merge });
  }
  return { columns, rows, origins };
}

// ──────────────────────────────── concat ────────────────────────────────

/** `pd.concat([a, b], axis=0, ignore_index=True)` і `pd.concat([a, b], axis=1)` */
export function concatFrames(a: Frame, b: Frame, axis: 0 | 1): OpResult {
  if (axis === 0) {
    const columns = [...a.columns, ...b.columns.filter((c) => !a.columns.includes(c))];
    const pick = (f: Frame, row: Cell[]) => columns.map((c) => (f.columns.includes(c) ? row[f.columns.indexOf(c)] : null));
    return {
      columns,
      rows: [...a.rows.map((r) => pick(a, r)), ...b.rows.map((r) => pick(b, r))],
      origins: [...a.rows.map((_, i) => ({ a: [i], b: [] })), ...b.rows.map((_, j) => ({ a: [], b: [j] }))],
    };
  }
  const n = Math.max(a.rows.length, b.rows.length);
  const rows: Cell[][] = [];
  const origins: RowOrigin[] = [];
  for (let i = 0; i < n; i++) {
    rows.push([...(a.rows[i] ?? a.columns.map(() => null)), ...(b.rows[i] ?? b.columns.map(() => null))]);
    origins.push({ a: i < a.rows.length ? [i] : [], b: i < b.rows.length ? [i] : [] });
  }
  return { columns: [...a.columns, ...b.columns], rows, origins };
}

// ──────────────────────────────── groupby ────────────────────────────────

/** `df.groupby(key, as_index=False)[value].agg(agg)` */
export function groupFrame(f: Frame, key: string, value: string, agg: AggName): OpResult {
  const ki = colIndex(f, key);
  const vi = colIndex(f, value);
  const groups = new Map<string, { key: Cell; members: number[] }>();
  f.rows.forEach((r, n) => {
    if (r[ki] === null) return; // groupby за замовчуванням відкидає NaN у ключі
    const id = `${typeof r[ki]}:${r[ki]}`;
    const g = groups.get(id) ?? { key: r[ki], members: [] };
    g.members.push(n);
    groups.set(id, g);
  });
  const sorted = [...groups.values()].sort((x, y) => compareKeys(x.key, y.key));
  return {
    columns: [key, value],
    rows: sorted.map((g) => [g.key, aggregate(agg, g.members.map((n) => f.rows[n][vi]))]),
    origins: sorted.map((g) => ({ a: g.members, b: [] })),
  };
}

// ──────────────────────────────── pivot / melt / stack ────────────────────────────────

/** `df.pivot_table(index=index, columns=columns, values=values, aggfunc=agg).reset_index()` */
export function pivotFrame(f: Frame, index: string, columns: string, values: string, agg: AggName): OpResult {
  const ii = colIndex(f, index);
  const ci = colIndex(f, columns);
  const vi = colIndex(f, values);
  const rowKeys = [...new Set(f.rows.map((r) => r[ii]))].sort(compareKeys);
  const colKeys = [...new Set(f.rows.map((r) => r[ci]))].sort(compareKeys);
  const origins: RowOrigin[] = [];
  const rows = rowKeys.map((rk) => {
    const members = f.rows.map((r, n) => (r[ii] === rk ? n : -1)).filter((n) => n >= 0);
    origins.push({ a: members, b: [] });
    return [
      rk,
      ...colKeys.map((ck) => {
        const cell = members.filter((n) => f.rows[n][ci] === ck).map((n) => f.rows[n][vi]);
        return cell.length ? aggregate(agg, cell) : null;
      }),
    ] as Cell[];
  });
  return { columns: [index, ...colKeys.map(String)], rows, origins };
}

/** `wide.melt(id_vars=[idVar])` */
export function meltFrame(wide: Frame, idVar: string): OpResult {
  const ii = colIndex(wide, idVar);
  const valueCols = wide.columns.map((c, n) => ({ c, n })).filter((x) => x.n !== ii);
  const rows: Cell[][] = [];
  const origins: RowOrigin[] = [];
  for (const { c, n } of valueCols) {
    wide.rows.forEach((r, i) => {
      rows.push([r[ii], c, r[n]]);
      origins.push({ a: [i], b: [] });
    });
  }
  return { columns: [idVar, "variable", "value"], rows, origins };
}

/** `wide.set_index(idVar).stack().rename('value').rename_axis([idVar, 'month']).reset_index()` */
export function stackFrame(wide: Frame, idVar: string): OpResult {
  const ii = colIndex(wide, idVar);
  const valueCols = wide.columns.map((c, n) => ({ c, n })).filter((x) => x.n !== ii);
  const rows: Cell[][] = [];
  const origins: RowOrigin[] = [];
  wide.rows.forEach((r, i) => {
    for (const { c, n } of valueCols) {
      if (r[n] === null) continue; // stack() за замовчуванням відкидає пропуски
      rows.push([r[ii], c, r[n]]);
      origins.push({ a: [i], b: [] });
    }
  });
  return { columns: [idVar, "month", "value"], rows, origins };
}

/** `long.set_index([idVar, 'month'])['value'].unstack().reset_index()` */
export function unstackFrame(long: Frame, idVar: string): OpResult {
  const ii = colIndex(long, idVar);
  const mi = colIndex(long, "month");
  const vi = colIndex(long, "value");
  const rowKeys: Cell[] = [];
  long.rows.forEach((r) => {
    if (!rowKeys.includes(r[ii])) rowKeys.push(r[ii]);
  });
  const colKeys = [...new Set(long.rows.map((r) => r[mi]))].sort(compareKeys);
  // unstack зберігає порядок першої появи рядків лише після сортування індексу: ключі рядків теж сортуються.
  const sortedRows = [...rowKeys].sort(compareKeys);
  const origins: RowOrigin[] = [];
  const rows = sortedRows.map((rk) => {
    const members = long.rows.map((r, n) => (r[ii] === rk ? n : -1)).filter((n) => n >= 0);
    origins.push({ a: members, b: [] });
    return [rk, ...colKeys.map((ck) => long.rows.find((r) => r[ii] === rk && r[mi] === ck)?.[vi] ?? null)] as Cell[];
  });
  return { columns: [idVar, ...colKeys.map(String)], rows, origins };
}

// ──────────────────────────────── звірка з Pandas ────────────────────────────────

export interface FrameCase {
  name: string;
  /** Python-код, що збирає таблицю у змінну `result`. Виконується в Pyodide. */
  pandas: string;
  expected: Frame;
}

const py = (f: Frame) => `pd.DataFrame(${JSON.stringify(f.rows.map((r) => Object.fromEntries(f.columns.map((c, i) => [c, r[i]]))))})[${JSON.stringify(f.columns)}]`;

export function frameCases(): FrameCase[] {
  const cases: FrameCase[] = [];
  const withoutIndicatorCol = (r: OpResult): Frame => ({ columns: r.columns, rows: r.rows });
  for (const [label, customers] of [["без дублів", CUSTOMERS], ["з дублями", CUSTOMERS_DUP]] as const) {
    for (const how of HOWS) {
      cases.push({
        name: `merge ${how} (${label})`,
        pandas: `import pandas as pd\nleft = ${py(ORDERS)}\nright = ${py(customers)}\nresult = left.merge(right, on='customer_id', how='${how}', indicator=True)\nresult['_merge'] = result['_merge'].astype(str)`,
        expected: withoutIndicatorCol(mergeFrames(ORDERS, customers, "customer_id", how)),
      });
    }
  }
  for (const axis of [0, 1] as const) {
    cases.push({
      name: `concat axis=${axis}`,
      pandas: `import pandas as pd\na = ${py(SALES_Q1)}\nb = ${py(axis === 0 ? SALES_Q2 : SALES_RIGHT)}\nresult = pd.concat([a, b], axis=${axis}${axis === 0 ? ", ignore_index=True" : ""})`,
      expected: concatFrames(SALES_Q1, axis === 0 ? SALES_Q2 : SALES_RIGHT, axis),
    });
  }
  for (const agg of AGGS) {
    cases.push({
      name: `groupby ${agg}`,
      pandas: `import pandas as pd\ndf = ${py(LONG_SALES)}\nresult = df.groupby('region', as_index=False)['revenue'].agg('${agg}')`,
      expected: groupFrame(LONG_SALES, "region", "revenue", agg),
    });
    cases.push({
      name: `pivot_table ${agg}`,
      pandas: `import pandas as pd\ndf = ${py(LONG_SALES)}\nresult = df.pivot_table(index='region', columns='channel', values='revenue', aggfunc='${agg}').reset_index()`,
      expected: pivotFrame(LONG_SALES, "region", "channel", "revenue", agg),
    });
  }
  cases.push({
    name: "melt",
    pandas: `import pandas as pd\nwide = ${py(WIDE_SALES)}\nresult = wide.melt(id_vars=['region'])`,
    expected: meltFrame(WIDE_SALES, "region"),
  });
  cases.push({
    name: "stack",
    pandas: `import pandas as pd\nwide = ${py(WIDE_SALES)}\nresult = wide.set_index('region').stack().rename('value').rename_axis(['region', 'month']).reset_index()`,
    expected: stackFrame(WIDE_SALES, "region"),
  });
  cases.push({
    name: "unstack",
    pandas: `import pandas as pd\nlong = ${py(LONG_BY_MONTH)}\nresult = long.set_index(['region', 'month'])['value'].unstack().reset_index()\nresult.columns.name = None`,
    expected: unstackFrame(LONG_BY_MONTH, "region"),
  });
  return cases;
}

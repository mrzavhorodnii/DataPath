/** Розрахунок зведеної таблиці для <PivotTableBuilder>: рядки (до двох полів), стовпці, значення з агрегацією, фільтри, «% від підсумку». */

export type Agg = "sum" | "count" | "average" | "min" | "max" | "distinct";
export type ShowAs = "value" | "pct-total" | "pct-row" | "pct-col";

export interface PivotTable {
  columns: string[];
  rows: (string | number)[][];
}

export interface PivotConfig {
  rows: string[];
  cols: string[];
  value: string;
  agg: Agg;
  /** Фільтри: поле → допустимі значення (порожньо — без фільтра). */
  filters: Record<string, string[]>;
  showAs: ShowAs;
}

export interface PivotRow {
  labels: string[];
  /** Рядок проміжного підсумку за першим полем рядків. */
  subtotal: boolean;
  cells: (number | null)[];
  total: number | null;
}

export interface PivotResult {
  colKeys: string[];
  rows: PivotRow[];
  colTotals: (number | null)[];
  grandTotal: number | null;
  /** Відфільтрованих записів. */
  records: number;
}

export const AGG_LABELS: Record<Agg, string> = { sum: "Сума", count: "Кількість", average: "Середнє", min: "Мінімум", max: "Максимум", distinct: "Кількість унікальних" };

function aggregate(values: (number | string)[], agg: Agg): number | null {
  if (!values.length) return null;
  const nums = values.map(Number).filter((v) => Number.isFinite(v));
  switch (agg) {
    case "count":
      return values.length;
    case "distinct":
      return new Set(values).size;
    case "sum":
      return nums.reduce((a, b) => a + b, 0);
    case "average":
      return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
    case "min":
      return nums.length ? Math.min(...nums) : null;
    case "max":
      return nums.length ? Math.max(...nums) : null;
  }
}

const compare = (a: string, b: string) => a.localeCompare(b, "uk", { numeric: true });

export function computePivot(table: PivotTable, cfg: PivotConfig): PivotResult {
  const idx = new Map(table.columns.map((c, i) => [c, i]));
  const at = (row: (string | number)[], field: string) => row[idx.get(field) as number];
  const data = table.rows.filter((r) => Object.entries(cfg.filters).every(([f, allowed]) => !allowed.length || allowed.includes(String(at(r, f)))));
  const valueOf = (rows: (string | number)[][]) => aggregate(rows.map((r) => at(r, cfg.value)), cfg.agg);

  const colKeys = cfg.cols.length ? [...new Set(data.map((r) => String(at(r, cfg.cols[0]))))].sort(compare) : [];
  const keyOf = (r: (string | number)[], fields: string[]) => fields.map((f) => String(at(r, f)));

  const build = (subset: (string | number)[][]): { cells: (number | null)[]; total: number | null } => ({
    cells: cfg.cols.length ? colKeys.map((c) => valueOf(subset.filter((r) => String(at(r, cfg.cols[0])) === c))) : [],
    total: valueOf(subset),
  });

  const rows: PivotRow[] = [];
  if (!cfg.rows.length) {
    const all = build(data);
    rows.push({ labels: ["Разом"], subtotal: false, ...all });
  } else {
    const firsts = [...new Set(data.map((r) => keyOf(r, cfg.rows)[0]))].sort(compare);
    for (const first of firsts) {
      const inFirst = data.filter((r) => keyOf(r, cfg.rows)[0] === first);
      if (cfg.rows.length === 1) {
        rows.push({ labels: [first], subtotal: false, ...build(inFirst) });
      } else {
        rows.push({ labels: [first, ""], subtotal: true, ...build(inFirst) });
        const seconds = [...new Set(inFirst.map((r) => keyOf(r, cfg.rows)[1]))].sort(compare);
        for (const second of seconds) rows.push({ labels: ["", second], subtotal: false, ...build(inFirst.filter((r) => keyOf(r, cfg.rows)[1] === second)) });
      }
    }
  }
  const totals = build(data);
  const result: PivotResult = { colKeys, rows, colTotals: totals.cells, grandTotal: totals.total, records: data.length };
  return cfg.showAs === "value" ? result : applyShowAs(result, cfg);
}

/** «% від загального підсумку / підсумку по рядку / підсумку по стовпцю»: частки рахуємо від сум, тому режим має сенс для sum і count. */
function applyShowAs(r: PivotResult, cfg: PivotConfig): PivotResult {
  const frac = (v: number | null, base: number | null) => (v === null || !base ? null : v / base);
  const grand = r.grandTotal;
  const rows = r.rows.map((row) => {
    const rowBase = row.total;
    return {
      ...row,
      cells: row.cells.map((v, i) => frac(v, cfg.showAs === "pct-total" ? grand : cfg.showAs === "pct-row" ? rowBase : r.colTotals[i])),
      total: frac(row.total, cfg.showAs === "pct-total" ? grand : cfg.showAs === "pct-row" ? rowBase : grand),
    };
  });
  return {
    ...r,
    rows,
    colTotals: r.colTotals.map((v) => frac(v, cfg.showAs === "pct-col" ? v : grand)),
    grandTotal: r.grandTotal === null ? null : 1,
  };
}

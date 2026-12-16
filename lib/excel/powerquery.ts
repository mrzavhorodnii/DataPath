/** Навчальна модель Power Query: кроки очищення таблиці, код мовою M і таблиця після кожного кроку. */

export type Cell = string | number | null;
export interface Grid {
  columns: string[];
  rows: Cell[][];
}

export interface QueryStep {
  name: string;
  /** Що робить крок (простими словами). */
  note: string;
  /** Рядок мовою M, як його покаже рядок формул Power Query. */
  m: string;
  apply: (g: Grid) => Grid;
}

/** Вивантаження з облікової системи: заголовок на другому рядку, пробіли, дублікати, числа текстом і місяці в стовпцях. */
export const RAW: Grid = {
  columns: ["Column1", "Column2", "Column3", "Column4"],
  rows: [
    ["Виручка за містами, тис. ₴", null, null, null],
    ["Місто", "Січ", "Лют", "Бер"],
    ["  Київ", "1 200", "1 350", "1 500"],
    ["Львів ", "800", "760", "910"],
    ["Харків", "300", "340", "355"],
    ["Львів ", "800", "760", "910"],
    ["  Київ", "1 200", "1 350", "1 500"],
    [null, null, null, null],
    ["Полтава", "210", "190", "240"],
  ],
};

const trim = (v: Cell) => (typeof v === "string" ? v.trim() : v);
const toNumber = (v: Cell): Cell => (typeof v === "string" && /^[\d\s]+$/.test(v) && v.trim() ? Number(v.replace(/\s/g, "")) : v);

export const QUERY_STEPS: QueryStep[] = [
  { name: "Джерело", note: "Файл підключено: Power Query нічого не змінив, видно «сирі» рядки із заголовками Column1…Column4.", m: 'Source = Excel.Workbook(File.Contents("C:\\Звіти\\sales.xlsx"), null, true)', apply: (g) => g },
  {
    name: "Видалено верхні рядки",
    note: "Перший рядок — заголовок звіту, а не дані.",
    m: "Skipped = Table.Skip(Source, 1)",
    apply: (g) => ({ ...g, rows: g.rows.slice(1) }),
  },
  {
    name: "Підвищено заголовки",
    note: "Перший рядок стає назвами стовпців.",
    m: "Promoted = Table.PromoteHeaders(Skipped, [PromoteAllScalars = true])",
    apply: (g) => ({ columns: g.rows[0].map((c) => String(c)), rows: g.rows.slice(1) }),
  },
  {
    name: "Видалено порожні рядки",
    note: "Рядок без значень ні до чого не належить.",
    m: "NoBlanks = Table.SelectRows(Promoted, each not List.IsEmpty(List.RemoveMatchingItems(Record.FieldValues(_), {\"\", null})))",
    apply: (g) => ({ ...g, rows: g.rows.filter((r) => r.some((c) => c !== null && c !== "")) }),
  },
  {
    name: "Видалено зайві пробіли",
    note: "Text.Trim за всіма текстовими стовпцями: «  Київ» і «Київ» — одне й те саме.",
    m: "Trimmed = Table.TransformColumns(NoBlanks, {{\"Місто\", Text.Trim, type text}})",
    apply: (g) => ({ ...g, rows: g.rows.map((r) => r.map(trim)) }),
  },
  {
    name: "Видалено дублікати",
    note: "Повністю однакові рядки згортаються в один.",
    m: "Distinct = Table.Distinct(Trimmed)",
    apply: (g) => {
      const seen = new Set<string>();
      return { ...g, rows: g.rows.filter((r) => (seen.has(JSON.stringify(r)) ? false : (seen.add(JSON.stringify(r)), true))) };
    },
  },
  {
    name: "Змінено тип",
    note: "«1 200» — текст із пробілом; після зміни типу на число з ним можна рахувати.",
    m: 'Typed = Table.TransformColumnTypes(Distinct, {{"Січ", Int64.Type}, {"Лют", Int64.Type}, {"Бер", Int64.Type}})',
    apply: (g) => ({ ...g, rows: g.rows.map((r) => r.map(toNumber)) }),
  },
  {
    name: "Скасування згортання стовпців",
    note: "Місяці в стовпцях → одна колонка «Місяць» і одна «Виручка»: такий формат люблять зведені таблиці та звіти.",
    m: 'Unpivoted = Table.UnpivotOtherColumns(Typed, {"Місто"}, "Місяць", "Виручка")',
    apply: (g) => {
      const rows: Cell[][] = [];
      for (const r of g.rows) for (let c = 1; c < g.columns.length; c++) rows.push([r[0], g.columns[c], r[c]]);
      return { columns: [g.columns[0], "Місяць", "Виручка"], rows };
    },
  },
  {
    name: "Відсортовано",
    note: "Сортування за містом і виручкою.",
    m: 'Sorted = Table.Sort(Unpivoted, {{"Місто", Order.Ascending}, {"Виручка", Order.Descending}})',
    apply: (g) => ({
      ...g,
      rows: [...g.rows].sort((a, b) => String(a[0]).localeCompare(String(b[0]), "uk") || Number(b[2]) - Number(a[2])),
    }),
  },
];

export function runUntil(index: number, source: Grid = RAW): Grid {
  return QUERY_STEPS.slice(0, index + 1).reduce((g, s) => s.apply(g), source);
}

import { test } from "node:test";
import assert from "node:assert/strict";
import { computePivot, type PivotConfig, type PivotTable } from "../lib/excel/pivot";
import sample from "../data/excel/pivot-sample.json";

const TABLE: PivotTable = {
  columns: ["platform", "category", "revenue", "order_id"],
  rows: [
    ["ios", "Книги", 100, 1],
    ["ios", "Одежда", 300, 2],
    ["web", "Книги", 200, 3],
    ["web", "Книги", 400, 3],
  ],
};
const base: PivotConfig = { rows: ["platform"], cols: [], value: "revenue", agg: "sum", filters: {}, showAs: "value" };

test("сума за рядками і загальний підсумок", () => {
  const r = computePivot(TABLE, base);
  assert.deepEqual(r.rows.map((x) => [x.labels[0], x.total]), [["ios", 400], ["web", 600]]);
  assert.equal(r.grandTotal, 1000);
});

test("стовпці, середнє, кількість і унікальні", () => {
  const r = computePivot(TABLE, { ...base, cols: ["category"], agg: "average" });
  assert.deepEqual(r.colKeys, ["Книги", "Одежда"]);
  assert.deepEqual(r.rows[1].cells, [300, null]);
  assert.equal(computePivot(TABLE, { ...base, agg: "count" }).grandTotal, 4);
  assert.equal(computePivot(TABLE, { ...base, value: "order_id", agg: "distinct" }).grandTotal, 3);
});

test("два поля рядків дають проміжні підсумки; фільтр звужує дані", () => {
  const r = computePivot(TABLE, { ...base, rows: ["platform", "category"] });
  assert.deepEqual(r.rows.map((x) => [x.labels.join("|"), x.total]), [["ios|", 400], ["|Книги", 100], ["|Одежда", 300], ["web|", 600], ["|Книги", 600]]);
  const f = computePivot(TABLE, { ...base, filters: { category: ["Книги"] } });
  assert.equal(f.grandTotal, 700);
});

test("% від загального підсумку складається в 100%", () => {
  const r = computePivot(TABLE, { ...base, showAs: "pct-total" });
  assert.equal(Math.round(r.rows.reduce((s, x) => s + (x.total ?? 0), 0) * 100), 100);
  const col = computePivot(TABLE, { ...base, cols: ["category"], showAs: "pct-col" });
  assert.equal(Math.round((col.rows[0].cells[0] as number) * 100 + (col.rows[1].cells[0] as number) * 100), 100);
});

test("справжній зразок ShopFlow збігається з ручною сумою", () => {
  const table = { columns: sample.columns, rows: sample.rows as (string | number)[][] };
  const r = computePivot(table, { ...base, rows: ["platform"] });
  const manual = (sample.rows as (string | number)[][]).reduce((s, row) => s + (row[8] as number), 0);
  assert.equal(r.grandTotal, manual);
  assert.equal(r.records, 1200);
});

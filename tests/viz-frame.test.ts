import { test } from "node:test";
import assert from "node:assert/strict";
import { CUSTOMERS, CUSTOMERS_DUP, LONG_SALES, ORDERS, concatFrames, frameCases, groupFrame, mergeFrames, pivotFrame } from "../lib/viz/frame";

test("merge: кількість рядків за типами з’єднання", () => {
  const n = (how: "inner" | "left" | "right" | "outer") => mergeFrames(ORDERS, CUSTOMERS, "customer_id", how).rows.length;
  assert.deepEqual([n("inner"), n("left"), n("right"), n("outer")], [4, 5, 5, 6]);
});

test("merge: дублікати ключа справа розмножують рядки", () => {
  assert.equal(mergeFrames(ORDERS, CUSTOMERS_DUP, "customer_id", "inner").rows.length, 6);
});

test("merge: _merge розрізняє походження рядків", () => {
  const res = mergeFrames(ORDERS, CUSTOMERS, "customer_id", "outer");
  const kinds = res.rows.map((r) => r[r.length - 1]);
  assert.equal(kinds.filter((k) => k === "left_only").length, 1);
  assert.equal(kinds.filter((k) => k === "right_only").length, 1);
});

test("groupby і pivot: суми за групами збігаються із загальною сумою", () => {
  const total = LONG_SALES.rows.reduce((s, r) => s + (r[2] as number), 0);
  const grouped = groupFrame(LONG_SALES, "region", "revenue", "sum").rows.reduce((s, r) => s + (r[1] as number), 0);
  const pivoted = pivotFrame(LONG_SALES, "region", "channel", "revenue", "sum").rows.reduce((s, r) => s + r.slice(1).reduce<number>((a, v) => a + ((v as number | null) ?? 0), 0), 0);
  assert.equal(grouped, total);
  assert.equal(pivoted, total);
});

test("concat за рядками об’єднує стовпці за назвами", () => {
  const res = concatFrames({ columns: ["a"], rows: [[1]] }, { columns: ["a", "b"], rows: [[2, 3]] }, 0);
  assert.deepEqual(res.columns, ["a", "b"]);
  assert.deepEqual(res.rows, [[1, null], [2, 3]]);
});

test("набір перевірочних випадків для Pandas не порожній", () => {
  assert.ok(frameCases().length >= 20);
});

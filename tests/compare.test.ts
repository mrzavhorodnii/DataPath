import { test } from "node:test";
import assert from "node:assert/strict";
import { compareTables } from "../lib/grading/compare";

const t = (columns: string[], rows: unknown[][]) => ({ columns, rows });

test("однакові таблиці збігаються, порядок рядків за замовчуванням не важливий", () => {
  const a = t(["id", "n"], [[1, "a"], [2, "b"]]);
  const b = t(["id", "n"], [[2, "b"], [1, "a"]]);
  assert.equal(compareTables(a, b).ok, true);
  assert.equal(compareTables(a, b, { ordered: true }).ok, false);
});

test("numeric-рядки з PostgreSQL порівнюються як числа", () => {
  assert.equal(compareTables(t(["x"], [["5990.00"]]), t(["x"], [[5990]])).ok, true);
  assert.equal(compareTables(t(["x"], [["20.00000000000000000000"]]), t(["x"], [[20]])).ok, true);
  assert.equal(compareTables(t(["x"], [["0.1"]]), t(["x"], [[0.1 + 1e-12]])).ok, true);
  assert.equal(compareTables(t(["x"], [[1.5]]), t(["x"], [[1.6]])).ok, false);
});

test("NULL і NaN вважаються однаковими", () => {
  assert.equal(compareTables(t(["x"], [[null]]), t(["x"], [[Number.NaN]])).ok, true);
  assert.equal(compareTables(t(["x"], [[null]]), t(["x"], [[0]])).ok, false);
});

test("різна кількість стовпців і рядків пояснюється українською", () => {
  const r1 = compareTables(t(["a", "b"], [[1, 2]]), t(["a"], [[1]]));
  assert.equal(r1.ok, false);
  assert.match(r1.reason!, /кількість стовпців/);
  const r2 = compareTables(t(["a"], [[1], [2], [3]]), t(["a"], [[1]]));
  assert.match(r2.reason!, /Зайві рядки/);
  const r3 = compareTables(t(["a"], []), t(["a"], [[1]]));
  assert.match(r3.reason!, /Бракує рядків/);
});

test("назви стовпців перевіряються лише за вимогою, без урахування регістру", () => {
  const a = t(["Total"], [[1]]);
  const b = t(["total"], [[1]]);
  assert.equal(compareTables(a, t(["x"], [[1]])).ok, true);
  assert.equal(compareTables(a, b, { checkColumnNames: true }).ok, true);
  assert.equal(compareTables(a, t(["x"], [[1]]), { checkColumnNames: true }).ok, false);
});

test("JSON-значення порівнюються незалежно від порядку ключів", () => {
  assert.equal(compareTables(t(["j"], [[{ a: 1, b: 2 }]]), t(["j"], [[{ b: 2, a: 1 }]])).ok, true);
});

test("урізаний результат не проходить автоперевірку", () => {
  const r = compareTables(t(["a"], [[1]]), t(["a"], [[1]]), { gotTotalRows: 5, expectedTotalRows: 5 });
  assert.equal(r.ok, false);
  assert.match(r.reason!, /завеликий/);
});

test("причина розбіжності не розкриває еталонних значень", () => {
  const r = compareTables(t(["a"], [[41]]), t(["a"], [[42]]));
  assert.equal(r.ok, false);
  assert.doesNotMatch(r.reason!, /42/);
});

import { compareValues } from "../lib/grading/compare";

test("compareValues: числа з допуском, словники без урахування порядку ключів, списки з урахуванням порядку", () => {
  assert.equal(compareValues(0.1 + 0.2, 0.3).ok, true);
  assert.equal(compareValues({ a: 1, b: [1, 2] }, { b: [1, 2], a: 1 }).ok, true);
  assert.equal(compareValues([1, 2, 3], [3, 2, 1]).ok, false);
  assert.equal(compareValues(null, undefined).ok, true);
});

test("compareValues: повідомлення про хибний тип не розкриває еталон", () => {
  const res = compareValues("12", 12);
  assert.equal(res.ok, false);
  assert.match(res.reason ?? "", /число|кількість/);
  assert.doesNotMatch(res.reason ?? "", /\b12\b/);
});

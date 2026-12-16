import { test } from "node:test";
import assert from "node:assert/strict";
import { explainFormula } from "../lib/excel/explain";

const DATA = [
  ["Товар", "Цена", "Кол-во"],
  ["Чай", 120, 3],
  ["Кофе", 450, 1],
  ["Мед", 610, 2],
];

test("вкладені функції обчислюються зсередини назовні", () => {
  const steps = explainFormula('=IF(SUM(B2:B4)>1000,"много","мало")', DATA);
  assert.deepEqual(steps.map((s) => s.text), ["SUM(B2:B4)", "SUM(B2:B4)>1000", 'IF(SUM(B2:B4)>1000,"много","мало")']);
  assert.deepEqual(steps.map((s) => s.value), [1180, true, "много"]);
});

test("арифметика між викликами", () => {
  const steps = explainFormula("=SUM(B2:B4)*MAX(C2:C4)", DATA);
  assert.equal(steps.at(-1)?.value, 3540);
  assert.ok(steps.some((s) => s.text === "MAX(C2:C4)" && s.value === 3));
});

test("проста посилання і число лишаються єдиним кроком", () => {
  const steps = explainFormula("=B2*C2", DATA);
  assert.equal(steps.length, 1);
  assert.equal(steps[0].value, 360);
});

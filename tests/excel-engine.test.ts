import { test } from "node:test";
import assert from "node:assert/strict";
import { Sheet, a1, expandRange, parseA1 } from "../lib/excel/engine";
import { localizeError, toCanonical } from "../lib/excel/formula";

const data = [
  ["Товар", "Цена", "Кол-во", "Сумма"],
  ["Чай", 100, 3, "=B2*C2"],
  ["Кофе", 250, 2, "=B3*C3"],
  ["Какао", 0, 4, "=B4*C4"],
  ["Итого", null, null, "=SUM(D2:D4)"],
];

test("формули обчислюються, як в Excel", () => {
  const s = new Sheet(data);
  assert.equal(s.value(parseA1("D2")!), 300);
  assert.equal(s.value(parseA1("D5")!), 800);
  s.set(parseA1("B2")!, "200");
  assert.equal(s.value(parseA1("D5")!), 1100);
  assert.equal(s.raw(parseA1("D5")!), "=SUM(D2:D4)");
});

test("помилки повертаються як значення", () => {
  const s = new Sheet([[1, 0, "=A1/B1", "=NOSUCHFUNC(A1)", "=A1+\"x\""]]);
  assert.deepEqual(s.value({ col: 2, row: 0 }), { error: "#DIV/0!" });
  assert.deepEqual(s.value({ col: 3, row: 0 }), { error: "#NAME?" });
  assert.deepEqual(s.value({ col: 4, row: 0 }), { error: "#VALUE!" });
  assert.equal(localizeError("#DIV/0!", "ru"), "#ДЕЛ/0!");
});

test("російський ввід мовою Excel перетворюється на робочу формулу", () => {
  const s = new Sheet([[10, 20, 30, null]]);
  s.set({ col: 3, row: 0 }, toCanonical("=ЕСЛИ(СРЗНАЧ(A1:C1)>15;\"много\";\"мало\")", "ru"));
  assert.equal(s.value({ col: 3, row: 0 }), "много");
  s.set({ col: 3, row: 0 }, toCanonical("=ОКРУГЛ(A1*1,25;1)", "ru"));
  assert.equal(s.value({ col: 3, row: 0 }), 12.5);
});

test("залежності й попередники", () => {
  const s = new Sheet(data);
  const prec = s.precedents(parseA1("D5")!).map(a1).sort();
  assert.deepEqual(prec, ["D2", "D3", "D4"]);
  const dep = s.dependents(parseA1("B2")!).map(a1);
  assert.deepEqual(dep, ["D2"]);
  // Залежність через діапазон: на D3 посилається лише D5 (SUM(D2:D4)), а не весь діапазон.
  assert.deepEqual(s.dependents(parseA1("D3")!).map(a1), ["D5"]);
});

test("пошук і умовні суми", () => {
  const s = new Sheet([
    ["a", 1, "=VLOOKUP(\"b\",A1:B3,2,FALSE)"],
    ["b", 2, "=SUMIF(A1:A3,\"b\",B1:B3)"],
    ["c", 3, "=INDEX(B1:B3,MATCH(\"c\",A1:A3,0))"],
    [null, null, "=IFERROR(VLOOKUP(\"z\",A1:B3,2,FALSE),\"нет\")"],
    [null, null, "=SUMPRODUCT(B1:B3,B1:B3)"],
  ]);
  assert.equal(s.value({ col: 2, row: 0 }), 2);
  assert.equal(s.value({ col: 2, row: 1 }), 2);
  assert.equal(s.value({ col: 2, row: 2 }), 3);
  assert.equal(s.value({ col: 2, row: 3 }), "нет");
  assert.equal(s.value({ col: 2, row: 4 }), 14);
});

test("CONCAT реалізовано окремо (у HyperFormula її немає)", () => {
  const s = new Sheet([["Привет", "мир", "=CONCAT(A1,\", \",B1,\"!\")"]]);
  assert.equal(s.value({ col: 2, row: 0 }), "Привет, мир!");
});

test("адреси A1", () => {
  assert.deepEqual(parseA1("AB12"), { col: 27, row: 11 });
  assert.equal(a1({ col: 27, row: 11 }), "AB12");
  assert.deepEqual(expandRange("E2:E4").map(a1), ["E2", "E3", "E4"]);
  assert.equal(expandRange("B2:C3").length, 4);
  assert.equal(parseA1("не адрес"), null);
});

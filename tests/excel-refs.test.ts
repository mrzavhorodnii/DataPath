import { test } from "node:test";
import assert from "node:assert/strict";
import { modeOf, nextF4, shiftFormula, shiftRef } from "../lib/excel/refs";

test("відносне посилання рухається разом із формулою", () => {
  assert.equal(shiftRef("A1", 1, 0), "A2");
  assert.equal(shiftRef("A1", 0, 2), "C1");
  assert.equal(shiftRef("B2", 3, 3), "E5");
});

test("абсолютні та змішані посилання", () => {
  assert.equal(shiftRef("$A$1", 5, 5), "$A$1");
  assert.equal(shiftRef("$A1", 2, 2), "$A3");
  assert.equal(shiftRef("A$1", 2, 2), "C$1");
});

test("вихід за лівий або верхній край аркуша", () => {
  assert.equal(shiftRef("A1", -1, 0), null);
  assert.equal(shiftFormula("=A1+B1", -1, 0), "=#REF!+#REF!");
});

test("формула цілком: функції, рядки і діапазони не псуються", () => {
  assert.equal(shiftFormula("=$A2*B$1", 1, 1), "=$A3*C$1");
  assert.equal(shiftFormula("=SUM(A1:A3)+B1", 1, 1), "=SUM(B2:B4)+C2");
  assert.equal(shiftFormula('=IF(A1="A1";LOG10(2);B2)', 1, 0), '=IF(A2="A1";LOG10(2);B3)');
  assert.equal(shiftFormula("=VLOOKUP(A2,$E$1:$F$9,2,FALSE)", 1, 0), "=VLOOKUP(A3,$E$1:$F$9,2,FALSE)");
});

test("F4 перемикає типи посилань по колу", () => {
  assert.equal(nextF4("A1"), "$A$1");
  assert.equal(nextF4("$A$1"), "A$1");
  assert.equal(nextF4("A$1"), "$A1");
  assert.equal(nextF4("$A1"), "A1");
  assert.equal(modeOf("$A$1"), "absolute");
});

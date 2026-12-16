import { test } from "node:test";
import assert from "node:assert/strict";
import { QUERY_STEPS, runUntil } from "../lib/excel/powerquery";

test("кроки очищення: заголовки, пробіли, дублікати, типи", () => {
  const promoted = runUntil(2);
  assert.deepEqual(promoted.columns, ["Місто", "Січ", "Лют", "Бер"]);
  const noBlank = runUntil(3);
  assert.equal(noBlank.rows.length, 6);
  const distinct = runUntil(5);
  assert.deepEqual(distinct.rows.map((r) => r[0]), ["Київ", "Львів", "Харків", "Полтава"]);
  const typed = runUntil(6);
  assert.equal(typed.rows[0][1], 1200);
});

test("unpivot дає по рядку на місто і місяць; підсумок сходиться", () => {
  const out = runUntil(QUERY_STEPS.length - 1);
  assert.deepEqual(out.columns, ["Місто", "Місяць", "Виручка"]);
  assert.equal(out.rows.length, 12);
  assert.equal(out.rows.reduce((s, r) => s + Number(r[2]), 0), 1200 + 1350 + 1500 + 800 + 760 + 910 + 300 + 340 + 355 + 210 + 190 + 240);
});

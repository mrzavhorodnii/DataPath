import { test } from "node:test";
import assert from "node:assert/strict";
import { computeJoin } from "../lib/viz/join";
import { DUP_LEFT, DUP_RIGHT, TOY_ORDERS, TOY_USERS } from "../lib/viz/toy";

const run = (type: Parameters<typeof computeJoin>[0]) => computeJoin(type, TOY_USERS, TOY_ORDERS, "id", "user_id");

test("INNER: лише пари — 7 рядків, користувач 6 зник", () => {
  const r = run("INNER");
  assert.equal(r.result.length, 8); // 8 замовлень, і в кожного є користувач
  assert.ok(r.result.every((x) => x.left && x.right));
  assert.ok(!r.result.some((x) => x.left?.id === 6));
});

test("LEFT: додається користувач 6 з NULL справа", () => {
  const r = run("LEFT");
  assert.equal(r.result.length, 9);
  const lonely = r.result.filter((x) => x.right === null);
  assert.equal(lonely.length, 1);
  assert.equal(lonely[0].left?.id, 6);
});

test("ANTI: лише користувачі без замовлень", () => {
  const r = run("ANTI");
  assert.deepEqual(r.result.map((x) => x.left?.id), [6]);
});

test("RIGHT і FULL: у всіх замовлень є користувачі, тому RIGHT = INNER, FULL = LEFT", () => {
  assert.equal(run("RIGHT").result.length, 8);
  assert.equal(run("FULL").result.length, 9);
});

test("CROSS: 6 × 8 = 48 пар", () => {
  assert.equal(run("CROSS").result.length, 48);
});

test("дублікати ключів множать рядки: 2×2 + 1 = 5 при 3 рядках у кожній таблиці", () => {
  const r = computeJoin("INNER", DUP_LEFT, DUP_RIGHT, "user_id", "user_id");
  assert.equal(r.result.length, 5);
  assert.ok(r.result.length > DUP_LEFT.rows.length);
});

test("NULL у ключі пари не знаходить", () => {
  const left = { name: "a", columns: ["k"], rows: [{ k: null }, { k: 1 }] };
  const right = { name: "b", columns: ["k"], rows: [{ k: null }, { k: 1 }] };
  assert.equal(computeJoin("INNER", left, right, "k", "k").result.length, 1);
  assert.equal(computeJoin("FULL", left, right, "k", "k").result.length, 3);
});

test("у FULL після лівих кроків ідуть праві без пари", () => {
  const left = { name: "a", columns: ["k"], rows: [{ k: 1 }] };
  const right = { name: "b", columns: ["k"], rows: [{ k: 1 }, { k: 2 }] };
  const trace = computeJoin("FULL", left, right, "k", "k");
  assert.equal(trace.steps.length, 2);
  assert.equal(trace.steps[1].leftIndex, null);
});

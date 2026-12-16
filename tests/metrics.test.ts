import { test } from "node:test";
import assert from "node:assert/strict";
import { METRICS, METRIC_BY_ID, defaultValues, formatValue } from "../lib/metrics/defs";

const run = (id: string, patch: Record<string, number> = {}) => {
  const def = METRIC_BY_ID.get(id)!;
  const v = { ...defaultValues(def), ...patch };
  return { def, v, value: def.compute(v) };
};

test("усі метрики обчислюються на значеннях за замовчуванням і мають унікальні id", () => {
  const ids = new Set<string>();
  for (const m of METRICS) {
    assert.ok(!ids.has(m.id), m.id);
    ids.add(m.id);
    const v = defaultValues(m);
    const value = m.compute(v);
    assert.ok(Number.isFinite(value), `${m.id}: ${value}`);
    assert.ok(m.inputs.some((i) => i.key === m.chartInput), `${m.id}: chartInput`);
    assert.ok(m.interpret(value, v).length > 10);
    for (const i of m.inputs) assert.ok(i.min <= i.value && i.value <= i.max, `${m.id}.${i.key}`);
  }
});

test("формули: конверсія, LTV, NRR, NPS, окупність", () => {
  assert.ok(Math.abs(run("cr").value - 10.457) < 0.01); // 6411 / 61307
  assert.equal(run("ltv", { arpu: 300, margin: 70, churn: 6 }).value, 3500);
  assert.equal(run("nrr").value, 99); // (1 000 000 + 80 000 − 30 000 − 60 000) / 1 000 000
  assert.equal(run("nps", { promoters: 50, passives: 30, detractors: 20 }).value, 30);
  assert.equal(run("ltvcac", { ltv: 3000, cac: 1000 }).value, 3);
  assert.equal(run("breakeven", { fixed: 160, price: 20, variable: 10 }).value, 16);
  assert.ok(Number.isNaN(run("breakeven", { price: 10, variable: 20 }).value));
});

test("оцінки за орієнтирами", () => {
  assert.equal(run("churn", { churned: 20 }).def.verdict(2, {}), "great");
  assert.equal(run("churn").def.verdict(10, {}), "bad");
  assert.equal(run("ltvcac").def.verdict(3.2, {}), "good");
  assert.equal(run("aov").def.verdict(1, {}), "none");
});

test("форматування", () => {
  assert.equal(formatValue(Number.NaN, "%", 1), "—");
  assert.ok(formatValue(12.5, "%", 1).endsWith("%"));
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import {
  DELIVERY_HOURS,
  SPREAD_BASE,
  TEAM_SALARIES,
  boxStats,
  corr,
  corrSample,
  mode,
  percentileCont,
  percentileDisc,
  regression,
  shapeSample,
  stddev,
  varSamp,
} from "../lib/viz/stat-agg";

const close = (a: number | null, b: number | null) => (a === null || b === null ? a === b : Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)));
const values = (xs: number[]) => xs.map((x) => `(${x})`).join(", ");
const pairs = (ys: number[], xs: number[]) => xs.map((x, i) => `(${ys[i]}, ${x})`).join(", ");

test("перцентилі, мода і розкид збігаються з PostgreSQL", async () => {
  const db = new PGlite();
  const sets = [TEAM_SALARIES, [...TEAM_SALARIES, 1200], DELIVERY_HOURS, SPREAD_BASE.map((d) => 100 + 2 * d), [5, 5, 3, 3, 9], ...(["symmetric", "skewed", "outliers"] as const).map(shapeSample)];
  const ps = [0, 0.1, 0.25, 0.3, 0.5, 0.6, 0.75, 0.9, 0.95, 1];
  let checked = 0;
  for (const xs of sets) {
    const cols = ps.flatMap((p, i) => [`percentile_cont(${p}) WITHIN GROUP (ORDER BY x) AS c${i}`, `percentile_disc(${p}) WITHIN GROUP (ORDER BY x)::float8 AS d${i}`]);
    const sql = `SELECT ${cols.join(", ")}, mode() WITHIN GROUP (ORDER BY x)::float8 AS mo, variance(x)::float8 AS var, stddev(x)::float8 AS sd FROM (VALUES ${values(xs)}) AS t(x)`;
    const row = (await db.query<Record<string, number>>(sql)).rows[0];
    ps.forEach((p, i) => {
      assert.ok(close(percentileCont(xs, p), row[`c${i}`]), `percentile_cont(${p}) для [${xs.slice(0, 5)}…]`);
      assert.ok(close(percentileDisc(xs, p), row[`d${i}`]), `percentile_disc(${p}) для [${xs.slice(0, 5)}…]`);
      checked += 2;
    });
    assert.ok(close(mode(xs), row.mo), "mode");
    assert.ok(close(varSamp(xs), row.var), "variance");
    assert.ok(close(stddev(xs), row.sd), "stddev");
    checked += 3;
  }
  assert.ok(checked > 100);
  await db.close();
});

test("кореляція і регресія збігаються з PostgreSQL", async () => {
  const db = new PGlite();
  const cases = [corrSample("linear", 0.9), corrSample("linear", -0.5), corrSample("linear", 0), corrSample("curve"), corrSample("outlier")];
  for (const { x, y } of cases) {
    const sql = `SELECT corr(y, x) AS r, regr_slope(y, x) AS k, regr_intercept(y, x) AS b FROM (VALUES ${pairs(y, x)}) AS t(y, x)`;
    const row = (await db.query<{ r: number; k: number; b: number }>(sql)).rows[0];
    const reg = regression(y, x);
    assert.ok(close(corr(y, x), row.r), "corr");
    assert.ok(close(reg.slope, row.k), "regr_slope");
    assert.ok(close(reg.intercept, row.b), "regr_intercept");
  }
  // Немає розкиду — PostgreSQL повертає NULL.
  const flat = (await db.query<{ r: number | null }>("SELECT corr(y, x) AS r FROM (VALUES (1, 1), (1, 2), (1, 3)) AS t(y, x)")).rows[0];
  assert.equal(flat.r, null);
  assert.equal(corr([1, 1, 1], [1, 2, 3]), null);
  await db.close();
});

test("пресети візуалізатора показують те, що обіцяє урок", () => {
  const sym = shapeSample("symmetric");
  const skew = shapeSample("skewed");
  assert.ok(Math.abs(sym.reduce((a, b) => a + b) / sym.length - percentileCont(sym, 0.5)) < 2, "симетричне: середнє ≈ медіані");
  assert.ok(skew.reduce((a, b) => a + b) / skew.length > percentileCont(skew, 0.5) * 1.1, "хвіст вправо: середнє помітно більше за медіану");
  assert.equal(boxStats(shapeSample("outliers")).outliers.length >= 4, true, "викиди видно за правилом Тьюкі");
  const curve = corrSample("curve");
  assert.ok(Math.abs(corr(curve.y, curve.x)!) < 0.3, "дзвін: кореляція майже нульова");
  const out = corrSample("outlier");
  assert.ok(corr(out.y, out.x)! > 0.5, "одна точка створює сильну кореляцію");
  assert.ok(Math.abs(corr(out.y.slice(0, -1), out.x.slice(0, -1))!) < 0.3, "без неї зв’язку немає");
});

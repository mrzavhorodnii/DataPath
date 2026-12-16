import { test } from "node:test";
import assert from "node:assert/strict";
import { detectFeatures, detectInlineCode } from "../scripts/lib/sql-features";

const names = (sql: string) => detectFeatures(sql).map((h) => h.feature);

test("простий SELECT не потребує нічого, окрім самого SELECT", () => {
  assert.deepEqual(names("SELECT * FROM users;"), []);
});

test("ORDER BY і LIMIT прив’язані до уроку про сортування", () => {
  const hits = detectFeatures("SELECT id FROM users ORDER BY id LIMIT 5");
  assert.deepEqual(hits.map((h) => h.intro).sort(), ["order-limit", "order-limit"]);
});

test("ORDER BY всередині OVER — частина вікна, а не сортування", () => {
  const f = names("SELECT row_number() OVER (ORDER BY id) FROM users");
  assert.ok(!f.includes("order-by"));
  assert.ok(f.includes("window") && f.includes("fn:row_number"));
});

test("рядки і коментарі не вважаються кодом", () => {
  assert.deepEqual(names("SELECT 'ORDER BY id LIMIT 1' AS s -- WHERE x\nFROM t"), ["alias"]);
});

test("підзапит, CTE і LATERAL розрізняються", () => {
  assert.ok(names("SELECT * FROM (SELECT 1) t").includes("subquery"));
  const cte = names("WITH a AS (SELECT 1) SELECT * FROM a");
  assert.ok(cte.includes("cte") && !cte.includes("subquery"));
  assert.ok(names("SELECT * FROM a CROSS JOIN LATERAL (SELECT 1) b").includes("lateral"));
});

test("left(…) — функція, а left join — з’єднання", () => {
  assert.ok(names("SELECT left(name, 3) FROM t").includes("fn:left"));
  assert.ok(!names("SELECT * FROM a LEFT JOIN b ON a.id = b.id").includes("fn:left"));
});

test("FILTER і умовна агрегація знаходяться", () => {
  assert.ok(names("SELECT count(*) FILTER (WHERE x) FROM t").includes("filter"));
});

test("код у зворотних лапках із підказок розпізнається", () => {
  const hits = detectInlineCode("Використовуйте `LIMIT` і `round(x, 1)`, а ще `price` — просто стовпець.");
  assert.deepEqual(hits.map((h) => h.feature).sort(), ["fn:round", "limit"]);
});

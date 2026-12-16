import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { analyzePlan, parsePlan } from "../lib/viz/explain";
import { splitStatements } from "../lib/sql/split";

test("splitStatements: лапки, коментарі та $$ не ламають розбиття", () => {
  assert.deepEqual(splitStatements("SELECT 1; SELECT 2;"), ["SELECT 1", "SELECT 2"]);
  assert.deepEqual(splitStatements("SELECT ';'; -- ; коментар\nSELECT \"a;b\""), ["SELECT ';'", "-- ; коментар\nSELECT \"a;b\""]);
  assert.deepEqual(splitStatements("SELECT 'it''s; ok'"), ["SELECT 'it''s; ok'"]);
  assert.deepEqual(splitStatements("CREATE FUNCTION f() RETURNS int AS $$ SELECT 1; $$ LANGUAGE sql; SELECT f()"), ["CREATE FUNCTION f() RETURNS int AS $$ SELECT 1; $$ LANGUAGE sql", "SELECT f()"]);
  assert.deepEqual(splitStatements("/* a; b */ SELECT 1;;  ; "), ["/* a; b */ SELECT 1"]);
  assert.deepEqual(splitStatements("-- лише коментар"), []);
});

test("розбір справжнього плану: Seq Scan → Index Scan після створення індексу", async () => {
  const db = new PGlite();
  await db.exec("CREATE TABLE t AS SELECT g AS id, g % 1000 AS k, md5(g::text) AS s FROM generate_series(1, 20000) g; ANALYZE t;");
  const explain = async (q: string) => {
    const r = await db.query<{ "QUERY PLAN": unknown }>(`EXPLAIN (ANALYZE, FORMAT JSON) ${q}`);
    return parsePlan(r.rows[0]["QUERY PLAN"]);
  };

  const before = await explain("SELECT * FROM t WHERE id = 777");
  assert.ok(before.nodes.some((n) => n.type === "Seq Scan"), "без індексу очікується Seq Scan");
  const seq = before.nodes.find((n) => n.type === "Seq Scan")!;
  assert.match(seq.target ?? "", /таблиця t/);
  assert.ok((seq.rowsRemoved ?? 0) > 19000);
  assert.ok(analyzePlan(before).some((h) => h.level === "warn" && /Індекс/.test(h.text)));

  await db.exec("CREATE INDEX t_id_idx ON t (id); ANALYZE t;");
  const after = await explain("SELECT * FROM t WHERE id = 777");
  assert.ok(after.nodes.some((n) => /Index/.test(n.type)), "з індексом очікується Index Scan");

  const join = await explain("SELECT count(*) FROM t a JOIN t b ON a.k = b.k WHERE a.id < 50");
  assert.ok(join.nodes.length >= 4);
  for (const n of join.nodes) {
    assert.ok((n.selfMs ?? 0) >= 0, "власний час не буває від’ємним");
    assert.ok(n.share >= 0 && n.share <= 1);
  }
  assert.ok(join.executionMs! > 0);
  await db.close();
});

test("parsePlan відхиляє чужий JSON", () => {
  assert.throws(() => parsePlan({ foo: 1 }), /EXPLAIN/);
  assert.throws(() => parsePlan(null), /EXPLAIN/);
});

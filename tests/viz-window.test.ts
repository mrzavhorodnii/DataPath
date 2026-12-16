import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { SALES, computeWindow, frameError, usesFrame, windowSql, type Frame, type WindowConfig, type WindowFunction } from "../lib/viz/window";

const FUNCTIONS: WindowFunction[] = ["ROW_NUMBER", "RANK", "DENSE_RANK", "NTILE", "LAG", "LEAD", "FIRST_VALUE", "LAST_VALUE", "SUM", "AVG", "COUNT", "MIN", "MAX"];

const b = (kind: Frame["start"]["kind"], n?: number) => ({ kind, n });
const FRAMES: (Frame | null)[] = [
  null,
  { units: "ROWS", start: b("UNBOUNDED_PRECEDING"), end: b("CURRENT") },
  { units: "ROWS", start: b("PRECEDING", 2), end: b("CURRENT") },
  { units: "ROWS", start: b("PRECEDING", 1), end: b("FOLLOWING", 1) },
  { units: "ROWS", start: b("CURRENT"), end: b("UNBOUNDED_FOLLOWING") },
  { units: "ROWS", start: b("UNBOUNDED_PRECEDING"), end: b("UNBOUNDED_FOLLOWING") },
  { units: "ROWS", start: b("PRECEDING", 2), end: b("PRECEDING", 1) },
  { units: "ROWS", start: b("FOLLOWING", 1), end: b("FOLLOWING", 2) },
  { units: "RANGE", start: b("UNBOUNDED_PRECEDING"), end: b("CURRENT") },
  { units: "RANGE", start: b("CURRENT"), end: b("UNBOUNDED_FOLLOWING") },
  { units: "RANGE", start: b("PRECEDING", 1), end: b("FOLLOWING", 1) },
  { units: "RANGE", start: b("PRECEDING", 60), end: b("CURRENT") },
  { units: "GROUPS", start: b("UNBOUNDED_PRECEDING"), end: b("CURRENT") },
  { units: "GROUPS", start: b("PRECEDING", 1), end: b("FOLLOWING", 1) },
];

const close = (a: number | null, c: number | null) => (a === null || c === null ? a === c : Math.abs(a - c) < 1e-4);

test("модель віконних функцій збігається з PostgreSQL", async () => {
  const db = new PGlite();
  let checked = 0;
  const problems: string[] = [];

  for (const fn of FUNCTIONS) {
    const frames = usesFrame(fn) ? FRAMES : [null];
    for (const frame of frames) {
      if (frame && frameError(frame)) continue;
      for (const partition of [true, false]) {
        for (const orderBy of ["day", "amount"] as const) {
          for (const desc of [false, true]) {
            const cfg: WindowConfig = { fn, partition, orderBy, desc, frame, ntile: 3 };
            const js = computeWindow(SALES, cfg);
            const res = await db.query<{ platform: string; day: number; amount: number; result: string | number | null }>(windowSql(cfg));
            const pg = res.rows.map((r) => ({ platform: r.platform, day: Number(r.day), amount: Number(r.amount), result: r.result === null ? null : Number(r.result) }));
            const label = `${fn} ${JSON.stringify(frame)} part=${partition} ord=${orderBy}${desc ? " desc" : ""}`;
            checked++;

            if (orderBy === "day") {
              // Ключ унікальний у межах партиції... крім випадку без PARTITION BY: тоді день повторюється у двох платформах.
              if (!partition) {
                const a = SALES.map((_, i) => [SALES[i].amount, SALES[i].day, js.value[i]] as const).sort().map((x) => x.join("|"));
                const c = pg.map((r) => [r.amount, r.day, r.result] as const).sort().map((x) => x.join("|"));
                // Без партиції рядки з однаковим day — «рівні», порядок між ними не визначено: порівнюємо мультимножину результатів.
                const r4 = (v: number | null) => (v === null ? "null" : String(Math.round(v * 1e4)));
                const av = js.value.map(r4).sort().join(",");
                const cv = pg.map((r) => r.result).map(r4).sort().join(",");
                void a; void c;
                if (!usesFrame(fn) || frame === null || frame.units !== "ROWS") {
                  // FIRST_VALUE/LAST_VALUE за «рівних» рядків із різних платформ залежать від порядку рівних — PostgreSQL його не гарантує.
                  if (av !== cv && !["ROW_NUMBER", "NTILE", "LAG", "LEAD", "FIRST_VALUE", "LAST_VALUE"].includes(fn)) problems.push(`${label}: ${av} ≠ ${cv}`);
                }
                continue;
              }
              pg.forEach((r) => {
                const i = SALES.findIndex((s) => s.platform === r.platform && s.day === r.day);
                if (!close(js.value[i], r.result)) problems.push(`${label}: ${r.platform} день ${r.day}: JS=${js.value[i]} PG=${r.result}`);
              });
            } else {
              // Ключ — сума з нічиїми: порядок серед рівних не визначено, порівнюємо мультимножини (платформа, сума, результат).
              const norm = (rows: { platform: string; amount: number; result: number | null }[]) =>
                rows.map((r) => `${partition ? r.platform : "*"}|${r.amount}|${r.result === null ? "null" : Math.round(r.result * 1e4)}`).sort().join(";");
              const jsRows = SALES.map((s, i) => ({ platform: s.platform, amount: s.amount, result: js.value[i] }));
              const a = norm(jsRows);
              const c = norm(pg);
              if (a !== c) {
                // ROW_NUMBER / NTILE / LAG / LEAD і ROWS-рамки за нічиїх залежать від порядку рівних рядків — звіряємо лише стійкі до нічиїх.
                const tieSafe = fn === "RANK" || fn === "DENSE_RANK" || (usesFrame(fn) && (frame === null || frame.units !== "ROWS"));
                if (tieSafe) problems.push(`${label}: ${a} ≠ ${c}`);
              }
            }
          }
        }
      }
    }
  }
  await db.close();
  assert.ok(checked > 500, `перевірено замало конфігурацій: ${checked}`);
  assert.deepEqual(problems.slice(0, 10), [], `розбіжностей з PostgreSQL: ${problems.length}`);
});

test("відомі значення: накопичувальна сума і рейтинг з нічиїми", () => {
  const cfg: WindowConfig = { fn: "SUM", partition: true, orderBy: "day", desc: false, frame: { units: "ROWS", start: b("UNBOUNDED_PRECEDING"), end: b("CURRENT") }, ntile: 3 };
  const r = computeWindow(SALES, cfg);
  assert.deepEqual(r.value.slice(0, 5), [100, 200, 450, 630, 810]);

  const rank = computeWindow(SALES, { ...cfg, fn: "RANK", orderBy: "amount", desc: true, frame: null });
  assert.deepEqual(rank.value.slice(0, 5), [4, 4, 1, 2, 2]); // 250 → 1, 180 → 2, 2, 100 → 4, 4
  const dense = computeWindow(SALES, { ...cfg, fn: "DENSE_RANK", orderBy: "amount", desc: true, frame: null });
  assert.deepEqual(dense.value.slice(0, 5), [3, 3, 1, 2, 2]);
});

test("пастка LAST_VALUE: рамка за замовчуванням закінчується на поточному рядку", () => {
  const cfg: WindowConfig = { fn: "LAST_VALUE", partition: true, orderBy: "day", desc: false, frame: null, ntile: 3 };
  const byDefault = computeWindow(SALES, cfg);
  assert.deepEqual(byDefault.value.slice(0, 5), [100, 100, 250, 180, 180]); // дорівнює amount поточного рядка
  const whole = computeWindow(SALES, { ...cfg, frame: { units: "ROWS", start: b("UNBOUNDED_PRECEDING"), end: b("UNBOUNDED_FOLLOWING") } });
  assert.deepEqual(whole.value.slice(0, 5), [180, 180, 180, 180, 180]);
});

test("недопустимі рамки розпізнаються", () => {
  assert.match(frameError({ units: "ROWS", start: b("FOLLOWING", 1), end: b("CURRENT") })!, /правіше/);
  assert.match(frameError({ units: "ROWS", start: b("UNBOUNDED_FOLLOWING"), end: b("UNBOUNDED_FOLLOWING") })!, /UNBOUNDED FOLLOWING/);
  assert.equal(frameError({ units: "ROWS", start: b("PRECEDING", 1), end: b("CURRENT") }), null);
});

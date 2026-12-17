/**
 * Перевірка всіх завдань і прикладів пісочниць на справжніх рушіях:
 *  • SQL — запити виконуються в PGlite на повному датасеті і повертають рядки;
 *  • Python — еталонні розв’язки та приклади виконуються в Pyodide тієї самої версії, що й у браузері;
 *  • Excel — еталонні формули обчислюються без помилок.
 *
 *   bun run verify:exercises          (SQL і Excel, швидко)
 *   bun run verify:exercises --python   (плюс Python: завантажує Pyodide і пакети з CDN)
 */
import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { Sheet, a1, expandRange, parseA1 } from "../lib/excel/engine";
import { getAllExercises } from "../lib/exercises/load";
import { hasDualMode, toPythonExercise, toSqlExercise, type SqlExerciseData } from "../lib/exercises/types";
import { getAllLessons, getLesson } from "../lib/content";
import { splitStatements } from "../lib/sql/split";
import { compareTables, compareValues, type Table } from "../lib/grading/compare";
import { extractExcelSimulators, extractSandboxes } from "./lib/mdx-extract";
import { frameCases } from "../lib/viz/frame";
import { MEMORY_SCENARIOS } from "../lib/viz/memory";
import { PAIRS, withImports } from "../lib/sandbox/crosswalk";
import { SHEETS_EXAMPLES, PY_EXAMPLES, SQL_EXAMPLES } from "../lib/sandbox/examples";

const ROOT = process.cwd();
const DIR = path.join(ROOT, "public", "datasets", "shopflow");
const withPython = process.argv.includes("--python");
/** ONLY=st- — перевіряти лише завдання з таким префіксом id і уроки модуля з таким slug (для швидкої перевірки під час написання). */
const only = process.env.ONLY ?? "";
const onlyList = only ? only.split(",").map((x) => x.trim()) : [];
const failures: string[] = [];
let checked = 0;

const fail = (msg: string) => failures.push(msg);

/** Один рядок, у якому всі значення — числовий нуль (або порожньо): підозрілий еталон. */
function isZeroAnswer(t: Table): boolean {
  if (t.rows.length !== 1) return false;
  return t.rows[0].every((v) => v === null || v === false || (v !== "" && Number(v) === 0));
}
const ok = (msg: string) => console.log(`  ✓ ${msg}`);

async function loadDb(file: "schema" | "toy") {
  const db = new PGlite();
  await db.exec(fs.readFileSync(path.join(DIR, `${file}.sql`), "utf8"));
  if (file === "schema") {
    for (const t of ["users", "products", "orders", "order_items", "events", "subscriptions", "marketing_spend", "ab_test_results", "employees"]) {
      await db.query(`COPY ${t} FROM '/dev/blob' WITH (FORMAT csv, HEADER true)`, [], { blob: new Blob([fs.readFileSync(path.join(DIR, `${t}.csv`))]) });
    }
  }
  return db;
}

const pairSql = new Map<string, { columns: string[]; rows: unknown[][] }>();
const dualSql = new Map<string, { table: Table; ordered?: boolean; independentSeed?: boolean }>();

async function verifySql() {
  console.log("\nSQL (PGlite)");
  const full = await loadDb("schema");
  const toy = await loadDb("toy");
  const sqlItems: { ex: SqlExerciseData; label: string; dual: boolean; independentSeed?: boolean }[] = [];
  for (const ex of getAllExercises().values()) {
    if (only && !onlyList.some((o) => ex.id.startsWith(o))) continue;
    if (ex.type === "sql") {
      sqlItems.push({ ex, label: ex.id, dual: hasDualMode(ex), independentSeed: ex.python?.independentSeed });
    } else if (hasDualMode(ex)) {
      sqlItems.push({ ex: toSqlExercise(ex), label: `${ex.id}[sql]`, dual: true, independentSeed: ex.sql.independentSeed });
    }
  }
  for (const { ex, label, dual, independentSeed } of sqlItems) {
    const own = Boolean(ex.writable) || ex.dataset === "empty";
    const db = own ? (ex.dataset === "empty" ? new PGlite() : await loadDb(ex.dataset === "toy" ? "toy" : "schema")) : ex.dataset === "toy" ? toy : full;
    try {
      const res = await db.exec(ex.solution);
      const last = [...res].reverse().find((r) => r.fields.length > 0) ?? res[res.length - 1];
      checked++;
      const table: Table = { columns: last.fields.map((f) => f.name), rows: last.rows.map((r) => Object.values(r as Record<string, unknown>)) };
      if (!last.fields.length) fail(`${label}: розв’язок нічого не повертає`);
      else if (last.rows.length === 0) fail(`${label}: розв’язок повернув 0 рядків`);
      else if (last.rows.length > 20000) fail(`${label}: розв’язок повернув ${last.rows.length} рядків — забагато для автоперевірки`);
      else if (!ex.allowZero && isZeroAnswer(table)) fail(`${label}: відповідь — нуль; такий самий нуль дають і типові хибні розв’язки. Змініть умову або додайте "allowZero": true`);
      else {
        ok(`${label}: ${last.rows.length} рядк.`);
        if (dual) dualSql.set(ex.id, { table, ordered: ex.ordered, independentSeed });
      }
      if (ex.altSolution) {
        // Другий розв’язок проходить ту саму автоперевірку, що й відповідь учня (на свіжій копії для завдань на зміну даних).
        const altDb = own ? (ex.dataset === "empty" ? new PGlite() : await loadDb(ex.dataset === "toy" ? "toy" : "schema")) : db;
        try {
          const altRes = await altDb.exec(ex.altSolution);
          const altLast = [...altRes].reverse().find((r) => r.fields.length > 0) ?? altRes[altRes.length - 1];
          const alt: Table = { columns: altLast.fields.map((f) => f.name), rows: altLast.rows.map((r) => Object.values(r as Record<string, unknown>)) };
          const cmp = compareTables(alt, table, { ordered: ex.ordered, checkColumnNames: ex.checkColumnNames });
          checked++;
          if (cmp.ok) ok(`${label}: другий розв’язок збігся з еталоном`);
          else fail(`${label}: другий розв’язок розходиться з еталоном — ${cmp.reason}`);
        } catch (e) {
          fail(`${label}: другий розв’язок упав: ${(e as Error).message}`);
        } finally {
          if (own) await altDb.close();
        }
      }
    } catch (e) {
      fail(`${label}: ${(e as Error).message}`);
    } finally {
      if (own) await db.close();
    }
  }
  for (const ex of only ? [] : SQL_EXAMPLES) {
    if (ex.writable) {
      // Режим змін: перевіряємо на окремій копії toy-бази.
      const copy = await loadDb("toy");
      try {
        await copy.exec(ex.code);
        checked++;
        ok(`приклад «${ex.title}»`);
      } catch (e) {
        fail(`приклад «${ex.title}»: ${(e as Error).message}`);
      }
      await copy.close();
      continue;
    }
    try {
      const res = await (ex.dataset === "toy" ? toy : full).exec(ex.code);
      checked++;
      ok(`приклад «${ex.title}»: ${res[res.length - 1].rows.length} рядк.`);
    } catch (e) {
      fail(`приклад «${ex.title}»: ${(e as Error).message}`);
    }
  }
  // Пари «SQL ↔ Pandas»: SQL-частину виконуємо тут, звірка з Pandas — у verifyPython.
  for (const pair of only ? [] : PAIRS) {
    try {
      const res = await full.exec(pair.sql);
      const last = res[res.length - 1];
      pairSql.set(pair.title, { columns: last.fields.map((f) => f.name), rows: last.rows.map((r) => Object.values(r as Record<string, unknown>)) });
      checked++;
      ok(`пара «${pair.title}»: SQL, ${last.rows.length} рядк.`);
    } catch (e) {
      fail(`пара «${pair.title}»: SQL: ${(e as Error).message}`);
    }
  }
  // Запити користувачів у режимі «лише читання» мають відхилятися.
  await full.exec("SET default_transaction_read_only = on");
  try {
    await full.exec("DELETE FROM users");
    fail("у режимі читання DELETE не було відхилено");
  } catch (e) {
    const msg = (e as Error).message;
    if (/read-only/.test(msg)) ok("запис у спільній базі відхиляється");
    else fail(`несподівана помилка режиму читання: ${msg}`);
  }
  // SQL з уроків: кожна пісочниця і кожен EXPLAIN мають виконуватися.
  await toy.exec("SET default_transaction_read_only = on");
  let snippets = 0;
  for (const meta of getAllLessons()) {
    if (only && !onlyList.some((o) => meta.module === o || meta.id.startsWith(o))) continue;
    const lesson = getLesson(meta.module, meta.slug)!;
    for (const snip of extractSandboxes(lesson.source)) {
      if (snip.kind === "PythonSandbox") continue;
      const where = `${lesson.id}:${snip.line}`;
      const expectError = snip.expectError;
      let db: PGlite;
      let own = false;
      if (snip.writable) {
        db = snip.dataset === "empty" ? new PGlite() : await loadDb(snip.dataset === "toy" ? "toy" : "schema");
        own = true;
      } else {
        db = snip.dataset === "toy" ? toy : full;
      }
      try {
        const statements = splitStatements(snip.code);
        if (snip.kind === "ExplainVisualizer") {
          const last = statements.pop()!;
          for (const st of statements) await db.exec(st);
          await db.exec(`EXPLAIN (ANALYZE, FORMAT JSON) ${last}`);
        } else {
          const res = await db.exec(snip.code);
          if (snip.pair) {
            const last = res[res.length - 1];
            pairSql.set(`lesson:${where}`, { columns: last.fields.map((f) => f.name), rows: last.rows.map((r) => Object.values(r as Record<string, unknown>)) });
          }
        }
        snippets++;
        if (expectError) fail(`${where}: приклад позначений expectError, але виконався без помилки`);
      } catch (e) {
        if (expectError) snippets++;
        else fail(`${where}: ${(e as Error).message}`);
      } finally {
        if (own) await db.close();
      }
    }
  }
  ok(`SQL з уроків виконано: ${snippets} фрагментів`);
  checked += snippets;
  await full.close();
  await toy.close();
}

function verifyExcel() {
  console.log("\nТабличні формули (HyperFormula)");
  for (const ex of getAllExercises().values()) {
    if (ex.type !== "excel") continue;
    const answerCells = expandRange(ex.answerRange);
    const expectedCells = Object.keys(ex.expected ?? {}).flatMap((c) => expandRange(c));
    const gridRows = Math.max(ex.data.length, ...answerCells.map((c) => c.row + 1), ...expectedCells.map((c) => c.row + 1));
    const gridCols = Math.max(ex.data.reduce((m, r) => Math.max(m, r.length), 0), ...answerCells.map((c) => c.col + 1), ...expectedCells.map((c) => c.col + 1));
    const sheet = new Sheet(ex.data, { rows: gridRows, cols: gridCols });
    for (const [cell, formula] of Object.entries(ex.solution)) sheet.set(expandRange(cell)[0], formula);
    const bad = answerCells.filter((c) => {
      const v = sheet.value(c);
      return v === null || typeof v === "object";
    });
    const outOfBounds = answerCells.filter((c) => c.row >= sheet.rows || c.col >= sheet.cols);
    const extraSolutions = Object.keys(ex.solution).filter((cell) => {
      const [ref] = expandRange(cell);
      return !answerCells.some((a) => a.col === ref.col && a.row === ref.row);
    });
    checked++;
    if (bad.length) fail(`${ex.id}: помилка або порожньо в ${bad.map(a1).join(", ")}`);
    else if (outOfBounds.length) fail(`${ex.id}: клітинки відповіді поза сіткою ${outOfBounds.map(a1).join(", ")}`);
    else if (extraSolutions.length) fail(`${ex.id}: еталон заповнює недоступні для введення клітинки ${extraSolutions.join(", ")} поза answerRange (${ex.answerRange})`);
    else ok(`${ex.id}: ${answerCells.length} кл.`);
    const missing = answerCells.filter((c) => !(a1(c) in ex.solution));
    if (missing.length) fail(`${ex.id}: немає еталонних формул для ${missing.map(a1).join(", ")}`);
    sheet.destroy();
  }
  SHEETS_EXAMPLES.forEach((ex) => {
    const sheet = new Sheet(ex.data, { rows: ex.rows, cols: ex.cols });
    // У прикладах бувають навмисні помилки (урок про #ДІЛ/0!), тому перевіряємо лише, що книга будується і клітинки читаються.
    for (let r = 0; r < sheet.rows; r++) for (let c = 0; c < sheet.cols; c++) sheet.value({ col: c, row: r });
    checked++;
    ok(`приклад «${ex.title}»`);
    sheet.destroy();
  });

  // Таблиці-симулятори з уроків: формули обчислюються без помилок (крім прикладів з expectError) і повністю локалізовані українською.
  for (const meta of getAllLessons()) {
    if (only && !onlyList.some((o) => meta.module === o || meta.id.startsWith(o))) continue;
    const lesson = getLesson(meta.module, meta.slug)!;
    for (const snip of extractExcelSimulators(lesson.source)) {
      const where = `${lesson.id}:${snip.line}`;
      const sheet = new Sheet(snip.data, { rows: snip.rows ?? 8, cols: snip.cols ?? 6 });
      let errors = 0;
      for (let r = 0; r < sheet.rows; r++) {
        for (let c = 0; c < sheet.cols; c++) {
          const v = sheet.value({ col: c, row: r });
          if (v !== null && typeof v === "object") errors++;
        }
      }
      checked++;
      if (errors && !snip.expectError) fail(`${where}: у таблиці-симуляторі ${errors} кл. з помилкою (якщо це навмисно, додайте expectError)`);
      else if (!errors && snip.expectError) fail(`${where}: приклад позначений expectError, але помилок немає`);
      sheet.destroy();
    }
  }
  // Очікувані значення в завданнях Excel: еталон має давати те, що обіцяє `expected`.
  for (const ex of getAllExercises().values()) {
    if (ex.type !== "excel" || !ex.expected) continue;
    const sheet = new Sheet(ex.data);
    for (const [cell, formula] of Object.entries(ex.solution)) sheet.set(expandRange(cell)[0], formula);
    for (const [cell, want] of Object.entries(ex.expected)) {
      const got = sheet.value(expandRange(cell)[0]);
      checked++;
      const same = typeof want === "number" && typeof got === "number" ? Math.abs(got - want) <= 1e-6 * Math.max(1, Math.abs(want)) : got === want;
      if (!same) fail(`${ex.id}: ${cell} = ${JSON.stringify(got)}, очікувалось ${JSON.stringify(want)}`);
    }
    sheet.destroy();
  }
  void parseA1;
}

type Captured = { kind: string; columns?: string[]; rows?: unknown[][]; totalRows?: number; value?: unknown; json?: unknown };

function isZeroPy(c: Captured): boolean {
  if (c.kind === "scalar") return c.value === 0 || c.value === null;
  if (c.kind === "repr" && c.json && typeof c.json === "object" && !Array.isArray(c.json)) {
    const vals = Object.values(c.json as Record<string, unknown>);
    return vals.length > 0 && vals.every((v) => v === 0);
  }
  return false;
}

/** Та сама логіка, що в PandasExerciseView: списки і словники порівнюються за JSON, таблиці — як таблиці. */
function gradePython(got: Captured, want: Captured, ordered?: boolean, checkColumnNames = true) {
  const asJson = (v: Captured) => (v.kind === "repr" ? v.json : v.kind === "scalar" ? v.value : undefined);
  if (got.kind === "repr" || want.kind === "repr") {
    const g = asJson(got);
    const w = asJson(want);
    if (g === undefined || w === undefined) return { ok: false, reason: "різні типи результату" };
    return compareValues(g, w);
  }
  const toTable = (v: Captured): Table | null =>
    v.kind === "table" ? { columns: v.columns!, rows: v.rows! } : v.kind === "scalar" ? { columns: ["value"], rows: [[v.value]] } : null;
  const g = toTable(got);
  const w = toTable(want);
  if (!g || !w) return { ok: false, reason: "результат не таблиця і не число" };
  return compareTables(g, w, { ordered, checkColumnNames, gotTotalRows: got.totalRows, expectedTotalRows: want.totalRows });
}

/** Звіряє результат Python-еталона з результатом SQL-еталона того самого двомовного завдання. */
function compareDual(py: Captured, sql: Table, ordered?: boolean): { ok: boolean; reason?: string } {
  if (py.kind === "table") {
    return compareTables({ columns: py.columns!, rows: py.rows! }, sql, { ordered, checkColumnNames: false });
  }
  if (py.kind === "scalar") {
    return compareTables({ columns: ["value"], rows: [[py.value]] }, sql, { ordered: true, checkColumnNames: false });
  }
  if (py.kind === "repr" && py.json !== undefined) {
    if (Array.isArray(py.json)) {
      if (sql.rows.length === 1 && sql.columns.length === py.json.length) {
        return compareTables({ columns: sql.columns, rows: [py.json] }, sql, { ordered: true, checkColumnNames: false });
      }
      if (sql.columns.length === 1 && sql.rows.length === py.json.length) {
        return compareTables({ columns: sql.columns, rows: py.json.map((v) => [v]) }, sql, { ordered: true, checkColumnNames: false });
      }
      return { ok: false, reason: `список довжини ${py.json.length} не відповідає таблиці SQL ${sql.rows.length}×${sql.columns.length}` };
    }
    if (py.json !== null && typeof py.json === "object") {
      const obj = py.json as Record<string, unknown>;
      const entries = Object.entries(obj);
      // Варіант 1: один рядок SQL, де кожен ключ словника — окремий стовпець (можливо в іншому регістрі).
      if (sql.rows.length === 1 && sql.columns.length === entries.length) {
        const byLower = new Map(entries.map(([k, v]) => [k.toLowerCase(), v]));
        if (sql.columns.every((c) => byLower.has(c.toLowerCase()))) {
          const pyRow = sql.columns.map((c) => byLower.get(c.toLowerCase()));
          return compareTables({ columns: sql.columns, rows: [pyRow] }, sql, { ordered: true, checkColumnNames: false });
        }
      }
      // Варіант 2: двостовпчикова таблиця SQL «ключ, значення» (наприклад, для розподілу страт або XYZ).
      if (sql.columns.length === 2 && sql.rows.length === entries.length) {
        return compareTables({ columns: sql.columns, rows: entries.map(([k, v]) => [k, v]) }, sql, { ordered: false, checkColumnNames: false });
      }
      return { ok: false, reason: `словник із ключами [${entries.map(([k]) => k).join(", ")}] не відповідає стовпцям SQL [${sql.columns.join(", ")}] (${sql.rows.length} рядк.)` };
    }
    return compareTables({ columns: ["value"], rows: [[py.json]] }, sql, { ordered: true, checkColumnNames: false });
  }
  return { ok: false, reason: "невідомий формат Python-результату" };
}

async function verifyPython() {
  console.log("\nPython (Pyodide)");
  const worker = fs.readFileSync(path.join(ROOT, "public", "workers", "python.worker.js"), "utf8");
  const version = worker.match(/PYODIDE_VERSION = "([^"]+)"/)![1];
  const helpers = worker.match(/const HELPERS = `([\s\S]*?)`;\n\nasync function ensureRuntime/)![1].replace(/\\\\/g, "\\");
  const { loadPyodide } = await import("pyodide");
  type Pyodide = Awaited<ReturnType<typeof loadPyodide>>;
  let py: Pyodide;
  let runner: ReturnType<Pyodide["globals"]["get"]>;
  const boot = async () => {
    runner?.destroy();
    // Ядро беремо з node_modules, а пакети (pandas, matplotlib…) — з того самого CDN, що й браузерна версія.
    py = await loadPyodide({
      indexURL: path.join(ROOT, "node_modules", "pyodide") + "/",
      packageBaseUrl: `https://cdn.jsdelivr.net/pyodide/v${version}/full/`,
      packageCacheDir: path.join(ROOT, "node_modules", ".cache", "pyodide-packages"),
    });
    py.FS.mkdirTree("/data");
    await py.loadPackage(["pandas", "numpy", "matplotlib"]);
    for (const t of ["users", "products", "orders", "order_items", "events", "subscriptions", "marketing_spend", "ab_test_results", "employees"]) {
      py.FS.writeFile(`/data/${t}.csv`, fs.readFileSync(path.join(DIR, `${t}.csv`)));
    }
    await py.runPythonAsync(helpers);
    runner = py.globals.get("run_code");
  };
  await boot();
  // Після сотень запусків поспіль пам’ять Pyodide псується (рядки приходять у Python зі сміттям), тому
  // час від часу починаємо з чистого інтерпретатора — як браузер після перезавантаження сторінки.
  const RUNS_PER_BOOT = 300;
  let runs = 0;

  type RunOut = {
    error: { type: string; message: string } | null;
    captured: (Captured & { shape?: number[] }) | null;
    value: unknown;
    stdout: string;
    figures: string[];
  };
  const run = async (id: string, code: string, datasets: string[], capture: string | null) => {
    if (++runs % RUNS_PER_BOOT === 0) await boot();
    // Як у браузері: пакети (numpy, scipy, seaborn…) підвантажуються за імпортами в коді.
    await py.loadPackagesFromImports(code, { messageCallback: () => {}, errorCallback: () => {} });
    return JSON.parse(runner(id, code, datasets, capture, 200)) as RunOut;
  };

  for (const raw of getAllExercises().values()) {
    if (only && !onlyList.some((o) => raw.id.startsWith(o))) continue;
    const ex = raw.type === "python" ? raw : hasDualMode(raw) ? toPythonExercise(raw) : null;
    if (!ex) continue;
    const label = raw.type === "sql" ? `${raw.id}[py]` : raw.id;
    const res = await run(`ex:${label}`, ex.solution, ex.datasets, "result");
    checked++;
    if (res.error) fail(`${label}: ${res.error.type}: ${res.error.message}`);
    else if (!res.captured || (res.captured.kind === "repr" && res.captured.json === undefined)) fail(`${label}: result має бути таблицею, числом, рядком, списком або словником`);
    else if (res.captured.kind === "table" && res.captured.totalRows === 0) fail(`${label}: розв’язок повернув порожню таблицю`);
    else if (!ex.allowZero && isZeroPy(res.captured)) fail(`${label}: відповідь — нуль; такий самий нуль дають і типові хибні розв’язки. Змініть умову або додайте "allowZero": true`);
    else {
      ok(`${label}: ${res.captured.kind}${res.captured.totalRows !== undefined ? ` ${res.captured.totalRows} рядк.` : ""}`);
      const sqlRef = dualSql.get(raw.id);
      if (sqlRef && !sqlRef.independentSeed) {
        const cmp = compareDual(res.captured, sqlRef.table, sqlRef.ordered);
        checked++;
        if (cmp.ok) ok(`${raw.id}: SQL ↔ Pandas збіглися`);
        else fail(`${raw.id}: SQL і Pandas розходяться — ${cmp.reason}`);
      }
    }
    if (ex.altSolution && !res.error && res.captured) {
      const alt = await run(`alt:${label}`, ex.altSolution, ex.datasets, "result");
      checked++;
      if (alt.error || !alt.captured) fail(`${label}: другий розв’язок упав: ${alt.error ? `${alt.error.type}: ${alt.error.message}` : "немає result"}`);
      else {
        const cmp = gradePython(alt.captured, res.captured, ex.ordered, ex.checkColumnNames ?? true);
        if (cmp.ok) ok(`${label}: другий розв’язок збігся з еталоном`);
        else fail(`${label}: другий розв’язок розходиться з еталоном — ${cmp.reason}`);
      }
    }
  }
  let pyIndex = 0;
  for (const ex of only ? [] : PY_EXAMPLES) {
    const res = await run(`example:${pyIndex++}`, ex.code, ex.datasets, null);
    checked++;
    if (res.error) fail(`приклад «${ex.title}»: ${res.error.type}: ${res.error.message}`);
    else ok(`приклад «${ex.title}»${res.figures.length ? `, графік: ${res.figures.length}` : ""}`);
  }
  // Кожен фрагмент Python з уроків, що запускається.
  let lessonSnippets = 0;
  for (const meta of getAllLessons()) {
    if (only && !onlyList.some((o) => meta.module === o || meta.id.startsWith(o))) continue;
    const lesson = getLesson(meta.module, meta.slug)!;
    for (const snip of extractSandboxes(lesson.source)) {
      if (snip.kind !== "PythonSandbox") continue;
      const where = `${lesson.id}:${snip.line}`;
      const res = await run(`lesson:${where}`, snip.code, snip.datasets, null);
      lessonSnippets++;
      checked++;
      if (snip.expectError) {
        if (!res.error) fail(`${where}: приклад позначений expectError, але виконався без помилки`);
      } else if (res.error) fail(`${where}: ${res.error.type}: ${res.error.message}`);
      else if (snip.pair) {
        // MetricsSandbox: код Pandas має давати те саме, що SQL.
        const sql = pairSql.get(`lesson:${where}`);
        const v = res.value as { kind: string; columns?: string[]; rows?: unknown[][]; value?: unknown } | null;
        if (!v) fail(`${where}: Python-частина MetricsSandbox має закінчуватися виразом з результатом`);
        else if (sql) {
          const pandas = v.kind === "table" ? { columns: v.columns!, rows: v.rows! } : { columns: ["value"], rows: [[v.value]] };
          const cmp = compareTables(pandas, sql, { ordered: true, checkColumnNames: false });
          if (!cmp.ok) fail(`${where}: SQL і Pandas розходяться: ${cmp.reason}`);
        }
      }
    }
  }
  ok(`фрагментів Python з уроків: ${lessonSnippets}`);
  if (only) return;

  // Пари «SQL ↔ Pandas»: результати мають збігатися.
  for (const pair of PAIRS) {
    const sql = pairSql.get(pair.title);
    const res = await run(`pair:${pair.title}`, withImports(pair.pandas), pair.datasets, null);
    checked++;
    const v = res.value as { kind: string; columns?: string[]; rows?: unknown[][]; value?: unknown } | null;
    if (res.error || !v) {
      fail(`пара «${pair.title}», Pandas: ${res.error ? `${res.error.type}: ${res.error.message}` : "немає результату"}`);
      continue;
    }
    if (!sql) continue;
    const pandas = v.kind === "table" ? { columns: v.columns!, rows: v.rows! } : { columns: ["value"], rows: [[v.value]] };
    const cmp = compareTables(pandas, sql, { ordered: true, checkColumnNames: false });
    if (cmp.ok) ok(`пара «${pair.title}»: SQL і Pandas збіглися`);
    else fail(`пара «${pair.title}»: ${cmp.reason}`);
  }

  // Сценарії моделі пам’яті: підсумковий стан і посилання мають збігатися зі справжнім Python.
  for (const sc of MEMORY_SCENARIOS) {
    const code = sc.lines.join("\n");
    const last = sc.steps[sc.steps.length - 1];
    const names = Object.keys(last.names).filter((n) => /^[A-Za-z_]\w*$/.test(n));
    const probe = [
      code,
      `__reprs = {${names.map((n) => `${JSON.stringify(n)}: repr(${n})`).join(", ")}}`,
      `__checks = [bool(eval(c)) for c in ${JSON.stringify(sc.checks)}]`,
      `__same = {${names.flatMap((a) => names.filter((b) => a < b).map((b) => `${JSON.stringify(`${a}|${b}`)}: ${a} is ${b}`)).join(", ")}}`,
      "result = {'reprs': __reprs, 'checks': __checks, 'same': __same}",
    ].join("\n");
    const res = await run(`memory:${sc.id}`, probe, [], "result");
    checked++;
    const got = (res.captured as { json?: { reprs: Record<string, string>; checks: boolean[]; same: Record<string, boolean> } } | null)?.json;
    if (res.error || !got) {
      fail(`модель пам’яті «${sc.id}»: ${res.error ? `${res.error.type}: ${res.error.message}` : "немає результату"}`);
      continue;
    }
    const problems: string[] = [];
    for (const n of names) if (got.reprs[n] !== last.objects[last.names[n]].repr) problems.push(`repr(${n}) = ${got.reprs[n]}, на схемі ${last.objects[last.names[n]].repr}`);
    got.checks.forEach((v, i) => !v && problems.push(`не виконано: ${sc.checks[i]}`));
    for (const [pair, same] of Object.entries(got.same)) {
      const [a, b] = pair.split("|");
      if (same !== (last.names[a] === last.names[b])) problems.push(`${a} is ${b} = ${same}, на схемі інакше`);
    }
    if (problems.length) fail(`модель пам’яті «${sc.id}»: ${problems.join("; ")}`);
    else ok(`модель пам’яті «${sc.id}»`);
  }

  // Модель операцій візуалізатора DataFrame має збігатися зі справжнім Pandas.
  for (const c of frameCases()) {
    const res = await run(`frame:${c.name}`, c.pandas, [], "result");
    checked++;
    const got = res.captured as { kind: string; columns?: string[]; rows?: unknown[][] } | null;
    if (res.error || !got || got.kind !== "table") {
      fail(`візуалізатор DataFrame, ${c.name}: ${res.error ? `${res.error.type}: ${res.error.message}` : "Pandas не повернув таблицю"}`);
      continue;
    }
    const cmp = compareTables({ columns: got.columns!, rows: got.rows! }, c.expected, { ordered: true, checkColumnNames: true });
    if (cmp.ok) ok(`візуалізатор DataFrame: ${c.name}`);
    else fail(`візуалізатор DataFrame, ${c.name}: ${cmp.reason}`);
  }

  // Помилки Python мають повертатися як дані, а не валити воркер.
  const broken = await run("err", "x = 1\nprint(undefined_name)", [], null);
  if (broken.error?.type === "NameError") ok("помилка NameError повертається структурою");
  else fail("NameError не розпізнано");
  const syntax = await run("err2", "def f(:\n  pass", [], null);
  if (syntax.error?.type === "SyntaxError") ok("SyntaxError повертається структурою");
  else fail("SyntaxError не розпізнано");
  runner.destroy();
}

async function main() {
  await verifySql();
  verifyExcel();
  if (withPython) await verifyPython();
  else console.log("\nPython пропущено (додайте прапорець --python, потрібен інтернет).");

  if (failures.length) {
    console.error(`\nПроблеми (${failures.length}):\n` + failures.map((f) => `  ✗ ${f}`).join("\n"));
    process.exit(1);
  }
  console.log(`\n✓ Перевірено: ${checked}. Усе гаразд.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

/* Воркер SQL-пісочниці: справжній PostgreSQL (PGlite, WASM) всередині Web Worker.
 *
 * Протокол (усі повідомлення містять id запиту):
 *   → { id, cmd: "init", dataset: "shopflow" | "toy" | "empty", readOnly: boolean }
 *   → { id, cmd: "run", sql, maxRows }
 *   ← { id, progress: { label, loaded, total } }   — під час завантаження даних
 *   ← { id, ok: true, ... }                         — успіх
 *   ← { id, error: { message, code, detail, hint, position } }
 *
 * Таблиці датасету ShopFlow завантажуються ліниво: лише ті, що згадані в запиті, та їхні батьки за зовнішніми ключами.
 * Зупинка довгого запиту — terminate() воркера на боці сторінки.
 */
import { PGlite } from "../pglite/index.js";

// Шлях рахується від адреси самого воркера, тож працює і в корені сайту, і в підпапці GitHub Pages.
const DATA_BASE = new URL("../datasets/shopflow", self.location.href).href;

/** Таблиця → батьки за зовнішніми ключами (порядок завантаження). */
const DEPENDENCIES = {
  users: [],
  products: [],
  orders: ["users"],
  order_items: ["orders", "products"],
  events: ["users", "products"],
  subscriptions: ["users"],
  marketing_spend: [],
  ab_test_results: ["users"],
  employees: [],
};
const TABLE_ORDER = Object.keys(DEPENDENCIES);

// OID типів, які віддаємо «як є» (рядком), щоб не втрачати точність і не ловити зсув часових поясів.
const RAW_TYPES = [1082, 1083, 1114, 1184, 1266, 1186, 1700];
const INT8 = 20;

let db = null;
let dataset = "empty";
let readOnlyMode = false;
const loaded = new Set();
let queue = Promise.resolve();

function post(message) {
  self.postMessage(message);
}

function normalizeValue(v) {
  if (typeof v === "bigint") {
    return v >= BigInt(Number.MIN_SAFE_INTEGER) && v <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(v) : v.toString();
  }
  if (v instanceof Date) return v.toISOString();
  if (v instanceof Uint8Array) return "\\x" + Array.from(v, (b) => b.toString(16).padStart(2, "0")).join("");
  if (Array.isArray(v)) return v.map(normalizeValue);
  return v;
}

function serializeError(e) {
  return {
    message: String((e && e.message) || e),
    code: e && e.code,
    detail: e && e.detail,
    hint: e && e.hint,
    position: e && e.position !== undefined ? Number(e.position) : undefined,
  };
}

async function fetchText(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Не вдалося завантажити ${url}: HTTP ${r.status}`);
  return r.text();
}

async function fetchBlob(url, id, label) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Не вдалося завантажити ${url}: HTTP ${r.status}`);
  const total = Number(r.headers.get("content-length")) || 0;
  if (!r.body || !total) return r.blob();
  const reader = r.body.getReader();
  const chunks = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    // За gzip content-length — розмір стиснених даних, а ми рахуємо розпаковані: відсоток тоді невідомий.
    post({ id, progress: { label, loaded: received, total: received <= total ? total : 0 } });
  }
  return new Blob(chunks);
}

async function init(id, options) {
  dataset = options.dataset;
  db = await PGlite.create({
    parsers: {
      ...Object.fromEntries(RAW_TYPES.map((oid) => [oid, (x) => x])),
      [INT8]: (x) => {
        const n = Number(x);
        return Number.isSafeInteger(n) ? n : x;
      },
    },
  });
  loaded.clear();
  if (dataset === "shopflow") {
    await db.exec(await fetchText(`${DATA_BASE}/schema.sql`));
  } else if (dataset === "toy") {
    await db.exec(await fetchText(`${DATA_BASE}/toy.sql`));
    TABLE_ORDER.forEach((t) => loaded.add(t));
  }
  readOnlyMode = Boolean(options.readOnly);
  if (readOnlyMode) await db.exec("SET default_transaction_read_only = on");
  const res = await db.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY 1");
  post({ id, ok: true, tables: res.rows.map((r) => r.table_name) });
}

/** Завантажує відсутні таблиці датасету, згадані в запиті, разом із батьківськими. */
async function ensureTables(id, sql) {
  if (dataset !== "shopflow") return;
  const needed = new Set();
  const visit = (t) => {
    if (needed.has(t)) return;
    needed.add(t);
    DEPENDENCIES[t].forEach(visit);
  };
  for (const t of TABLE_ORDER) if (new RegExp(`\\b${t}\\b`, "i").test(sql)) visit(t);

  const missing = TABLE_ORDER.filter((t) => needed.has(t) && !loaded.has(t));
  for (const t of missing) {
    const label = `Завантажую таблицю ${t}…`;
    post({ id, progress: { label, loaded: 0, total: 0 } });
    const blob = await fetchBlob(`${DATA_BASE}/${t}.csv`, id, label);
    // Завантаження — службова операція: тимчасово знімаємо режим «лише читання».
    await db.exec("SET default_transaction_read_only = off");
    try {
      await db.query(`COPY ${t} FROM '/dev/blob' WITH (FORMAT csv, HEADER true)`, [], { blob });
    } finally {
      // Режим повертаємо лише там, де його було увімкнено: у змінюваних пісочницях запис має лишитися доступним.
      if (readOnlyMode) await db.exec("SET default_transaction_read_only = on");
    }
    loaded.add(t);
  }
}

async function run(id, sql, maxRows) {
  await ensureTables(id, sql);
  post({ id, progress: { label: "Виконую запит…", loaded: 0, total: 0 } });
  const started = performance.now();
  let results;
  try {
    results = await db.exec(sql, { rowMode: "array" });
  } catch (e) {
    // Помилка всередині BEGIN … залишає транзакцію «обірваною»: без відкату наступні запити теж падали б.
    try {
      await db.exec("ROLLBACK");
    } catch {
      /* транзакції не було */
    }
    throw e;
  }
  const elapsed = performance.now() - started;

  const out = results.map((r) => {
    const rows = r.rows.length > maxRows ? r.rows.slice(0, maxRows) : r.rows;
    return {
      columns: r.fields.map((f) => f.name),
      rows: rows.map((row) => row.map(normalizeValue)),
      totalRows: r.rows.length,
      affectedRows: r.affectedRows,
    };
  });
  post({ id, ok: true, results: out, elapsedMs: elapsed });
}

self.onmessage = (event) => {
  const msg = event.data;
  queue = queue
    .then(async () => {
      if (msg.cmd === "init") await init(msg.id, msg);
      else if (msg.cmd === "run") await run(msg.id, msg.sql, msg.maxRows ?? 1000);
    })
    .catch((e) => post({ id: msg.id, error: serializeError(e) }));
};

post({ ready: true });

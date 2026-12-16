/**
 * Перевірка датасету на справжньому PostgreSQL (PGlite): схема створюється, CSV завантажуються через COPY,
 * зовнішні ключі й CHECK-обмеження спрацьовують, словник даних збігається зі схемою,
 * а ключові аналітичні запити повертають правдоподібні числа.
 *
 *   bun run verify:dataset
 */
import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";

const ROOT = process.cwd();
const DIR = path.join(ROOT, "public", "datasets", "shopflow");
const LOAD_ORDER = ["users", "products", "orders", "order_items", "events", "subscriptions", "marketing_spend", "ab_test_results", "employees"];

const failures: string[] = [];
const check = (ok: boolean, message: string) => {
  if (!ok) failures.push(message);
};

async function show(db: PGlite, title: string, sql: string) {
  const res = await db.query<Record<string, unknown>>(sql);
  console.log(`\n— ${title}`);
  console.table(res.rows);
  return res.rows;
}

async function main() {
  const db = new PGlite();
  await db.exec(fs.readFileSync(path.join(ROOT, "data", "seed", "schema.sql"), "utf8"));

  const t0 = Date.now();
  for (const table of LOAD_ORDER) {
    const blob = new Blob([fs.readFileSync(path.join(DIR, `${table}.csv`))]);
    await db.query(`COPY ${table} FROM '/dev/blob' WITH (FORMAT csv, HEADER true)`, [], { blob });
  }
  console.log(`Завантаження в PGlite: ${((Date.now() - t0) / 1000).toFixed(1)} с`);

  // 1. Словник даних збігається зі схемою.
  const dictionary = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "seed", "dictionary.json"), "utf8")) as {
    table: string;
    columns: { name: string; type: string }[];
  }[];
  for (const t of dictionary) {
    const { rows } = await db.query<{ column_name: string }>(
      `SELECT column_name FROM information_schema.columns WHERE table_name = $1 ORDER BY ordinal_position`,
      [t.table],
    );
    const actual = rows.map((r) => r.column_name).join(",");
    const documented = t.columns.map((c) => c.name).join(",");
    check(actual === documented, `Словник не збігається зі схемою для ${t.table}: БД [${actual}] ≠ словник [${documented}]`);
  }
  check(dictionary.length === LOAD_ORDER.length, "У словнику не всі таблиці");

  // 2. Кількість рядків.
  const counts = await show(
    db,
    "Кількість рядків",
    LOAD_ORDER.map((t) => `SELECT '${t}' AS table_name, count(*)::int AS rows FROM ${t}`).join(" UNION ALL "),
  );
  const rowsOf = (t: string) => Number(counts.find((c) => c.table_name === t)?.rows);
  check(rowsOf("users") === 5000, "users ≠ 5000");
  check(Math.abs(rowsOf("orders") - 30000) < 600, "orders далеко от 30 000");
  check(Math.abs(rowsOf("events") - 200000) < 6000, "events далеко от 200 000");

  // 3. Змістовна цілісність, яку не виражає схема.
  const integrity = await show(
    db,
    "Порушення цілісності (усі значення мають бути 0)",
    `SELECT
       (SELECT count(*) FROM orders o JOIN users u ON u.id = o.user_id WHERE o.ordered_at < u.registered_at)::int AS orders_before_registration,
       (SELECT count(*) FROM events e JOIN users u ON u.id = e.user_id WHERE e.event_ts < u.registered_at)::int AS events_before_registration,
       (SELECT count(*) FROM order_items i JOIN orders o ON o.id = i.order_id JOIN products p ON p.id = i.product_id
          WHERE o.ordered_at::date < p.created_at)::int AS items_before_product_exists,
       (SELECT count(*) FROM order_items WHERE discount > quantity * unit_price)::int AS discount_over_total,
       (SELECT count(*) FROM products WHERE cost >= price)::int AS cost_not_below_price,
       (SELECT count(*) FROM subscriptions WHERE ended_at < started_at)::int AS subs_end_before_start,
       (SELECT count(*) FROM orders o WHERE NOT EXISTS (SELECT 1 FROM order_items i WHERE i.order_id = o.id))::int AS orders_without_items,
       (SELECT count(*) FROM employees e WHERE e.manager_id IS NOT NULL AND e.manager_id >= e.id)::int AS manager_after_employee`,
  );
  for (const [k, v] of Object.entries(integrity[0])) check(Number(v) === 0, `Порушення цілісності: ${k} = ${v}`);

  // 4. Виручка і замовлення за місяцями — видно сезонність і провал восени 2025.
  await show(
    db,
    "Замовлення і виручка за місяцями (completed)",
    `SELECT to_char(date_trunc('month', o.ordered_at), 'YYYY-MM') AS month,
            count(DISTINCT o.id)::int AS orders,
            round(sum(i.quantity * i.unit_price - i.discount))::bigint AS revenue
       FROM orders o JOIN order_items i ON i.order_id = o.id
      WHERE o.status = 'completed'
      GROUP BY 1 ORDER BY 1`,
  );

  await show(
    db,
    "Виручка за платформами у вікні 01.09–31.10.2025 (за тижнями)",
    `SELECT date_trunc('week', o.ordered_at)::date AS week, o.platform,
            round(sum(i.quantity * i.unit_price - i.discount))::bigint AS revenue
       FROM orders o JOIN order_items i ON i.order_id = o.id
      WHERE o.status = 'completed' AND o.ordered_at >= '2025-08-25' AND o.ordered_at < '2025-11-03'
      GROUP BY 1, 2 ORDER BY 1, 2`,
  );

  // 5. Статуси, промокоди, платформи.
  await show(db, "Статуси замовлень", `SELECT status, count(*)::int AS n, round(100.0 * count(*) / sum(count(*)) OVER (), 1) AS pct FROM orders GROUP BY 1 ORDER BY 2 DESC`);
  await show(db, "Промокоди", `SELECT coalesce(promo_code, '—') AS promo, count(*)::int AS n FROM orders GROUP BY 1 ORDER BY 2 DESC`);

  // 6. Воронка за подіями (за сесіями).
  const funnel = await show(
    db,
    "Воронка за сесіями (події застосунку)",
    `SELECT count(DISTINCT session_id) FILTER (WHERE event_type = 'app_open')::int AS app_open,
            count(DISTINCT session_id) FILTER (WHERE event_type = 'view_item')::int AS view_item,
            count(DISTINCT session_id) FILTER (WHERE event_type = 'add_to_cart')::int AS add_to_cart,
            count(DISTINCT session_id) FILTER (WHERE event_type = 'checkout')::int AS checkout,
            count(DISTINCT session_id) FILTER (WHERE event_type = 'purchase')::int AS purchase
       FROM events`,
  );
  const f = funnel[0] as Record<string, number>;
  check(f.app_open >= f.view_item && f.view_item >= f.add_to_cart && f.add_to_cart >= f.checkout && f.checkout >= f.purchase, "Воронка не монотонна");

  await show(
    db,
    "Конверсія кошик → оформлення, Android та iOS за тижнями (вересень–жовтень)",
    `SELECT date_trunc('week', event_ts)::date AS week, platform,
            round(100.0 * count(DISTINCT session_id) FILTER (WHERE event_type = 'checkout')
                  / nullif(count(DISTINCT session_id) FILTER (WHERE event_type = 'add_to_cart'), 0), 1) AS cart_to_checkout_pct
       FROM events
      WHERE event_ts >= '2025-08-25' AND event_ts < '2025-11-03'
      GROUP BY 1, 2 ORDER BY 1, 2`,
  );

  await show(
    db,
    "Події: версії застосунку в app_open (JSONB)",
    `SELECT properties->>'app_version' AS app_version, platform, count(*)::int AS opens
       FROM events WHERE event_type = 'app_open' GROUP BY 1, 2 ORDER BY 1, 2`,
  );

  // 7. Канали: CAC і основа ROMI.
  await show(
    db,
    "CAC за каналами (витрати / нові користувачі)",
    `WITH s AS (SELECT channel, sum(spend) AS spend FROM marketing_spend GROUP BY 1),
          n AS (SELECT acquisition_channel AS channel, count(*) AS users FROM users GROUP BY 1)
     SELECT n.channel, n.users::int, round(s.spend)::bigint AS spend, round(s.spend / n.users) AS cac
       FROM n LEFT JOIN s USING (channel) ORDER BY n.users DESC`,
  );

  await show(
    db,
    "Частка покупців і замовлень на покупця за каналами",
    `SELECT u.acquisition_channel AS channel,
            round(100.0 * count(DISTINCT o.user_id) / count(DISTINCT u.id), 1) AS buyers_pct,
            round(count(DISTINCT o.id)::numeric / nullif(count(DISTINCT o.user_id), 0), 2) AS orders_per_buyer
       FROM users u LEFT JOIN orders o ON o.user_id = u.id GROUP BY 1 ORDER BY 2 DESC`,
  );

  // 8. A/B-тести.
  const ab = await show(
    db,
    "A/B-тести",
    `SELECT experiment, group_name, count(*)::int AS users,
            round(100.0 * avg(converted::int), 2) AS cr_pct, round(avg(revenue), 1) AS revenue_per_user
       FROM ab_test_results GROUP BY 1, 2 ORDER BY 1, 2`,
  );
  check(ab.length === 4, "Очікувалось 2 експерименти × 2 групи");

  await show(
    db,
    "Підписки: статус і план",
    `SELECT plan, status, count(*)::int AS n, round(avg(mrr), 1) AS avg_mrr FROM subscriptions GROUP BY 1, 2 ORDER BY 1, 2`,
  );

  // 9. Ієрархія співробітників (рекурсивний CTE).
  await show(
    db,
    "Оргструктура: співробітників на кожному рівні (рекурсивний CTE)",
    `WITH RECURSIVE tree AS (
       SELECT id, manager_id, 1 AS depth FROM employees WHERE manager_id IS NULL
       UNION ALL
       SELECT e.id, e.manager_id, t.depth + 1 FROM employees e JOIN tree t ON e.manager_id = t.id
     ) SELECT depth, count(*)::int AS employees FROM tree GROUP BY 1 ORDER BY 1`,
  );

  // 10. «Бруд» у users для уроків очищення.
  await show(
    db,
    "Бруд у users",
    `SELECT count(*) FILTER (WHERE gender IS NULL)::int AS gender_null,
            count(*) FILTER (WHERE gender IN ('male', 'female'))::int AS gender_nonstandard,
            count(*) FILTER (WHERE age IS NULL)::int AS age_null,
            count(*) FILTER (WHERE age < 16 OR age > 100)::int AS age_outliers,
            count(*) FILTER (WHERE city IS NULL)::int AS city_null,
            count(*) FILTER (WHERE city <> trim(city))::int AS city_padded,
            count(*) FILTER (WHERE city <> initcap(trim(city)) AND city = lower(city))::int AS city_lowercase
       FROM users`,
  );
  await show(
    db,
    "Бруд у events",
    `SELECT (SELECT count(*) FROM (SELECT 1 FROM events GROUP BY user_id, session_id, event_ts, event_type, product_id HAVING count(*) > 1) d)::int AS duplicate_groups,
            count(*) FILTER (WHERE event_type = 'view_item' AND product_id IS NULL)::int AS view_without_product
       FROM events`,
  );

  // 11. Перевірка спрацьовування обмежень.
  for (const [name, sql] of [
    ["CHECK за статусом замовлення", `INSERT INTO orders VALUES (999999, 1, now(), 'bogus', NULL, 'card', 'web')`],
    ["FK order_items → orders", `INSERT INTO order_items VALUES (999999, 1, 1, 100, 0)`],
  ] as const) {
    let rejected = false;
    try {
      await db.exec(sql);
    } catch {
      rejected = true;
    }
    check(rejected, `Обмеження не спрацювало: ${name}`);
  }

  await db.close();

  // Toy-база: завантажується без помилок, у кожній таблиці 5–10 рядків.
  const toy = new PGlite();
  await toy.exec(fs.readFileSync(path.join(DIR, "toy.sql"), "utf8"));
  const toyCounts = await show(
    toy,
    "Toy-база: рядків у таблицях",
    LOAD_ORDER.map((t) => `SELECT '${t}' AS table_name, count(*)::int AS rows FROM ${t}`).join(" UNION ALL "),
  );
  for (const row of toyCounts) {
    const n = Number(row.rows);
    check(n >= 5 && n <= 10, `Toy: у ${String(row.table_name)} ${n} рядків (потрібно 5–10)`);
  }
  await toy.close();

  if (failures.length) {
    console.error(`\nПроблеми (${failures.length}):\n` + failures.map((x) => `  ✗ ${x}`).join("\n"));
    process.exit(1);
  }
  console.log("\n✓ Датасет пройшов усі перевірки.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

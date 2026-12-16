/**
 * Швидко виконати SQL на датасеті ShopFlow з консолі (для авторів уроків):
 *
 *   echo "SELECT count(*) FROM users; SELECT 1" | bun run --silent q
 *   bun run --silent q --toy < query.sql
 */
import fs from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { splitStatements } from "../lib/sql/split";

const DIR = "public/datasets/shopflow";

async function main() {
  const toy = process.argv.includes("--toy");
  const db = new PGlite();
  await db.exec(fs.readFileSync(`${DIR}/${toy ? "toy" : "schema"}.sql`, "utf8"));
  if (!toy) {
    for (const t of ["users", "products", "orders", "order_items", "events", "subscriptions", "marketing_spend", "ab_test_results", "employees"]) {
      await db.query(`COPY ${t} FROM '/dev/blob' WITH (FORMAT csv, HEADER true)`, [], { blob: new Blob([fs.readFileSync(`${DIR}/${t}.csv`)]) });
    }
  }
  const input = fs.readFileSync(0, "utf8");
  for (const sql of splitStatements(input)) {
    const label = sql.replace(/\s+/g, " ").slice(0, 100);
    try {
      const res = await db.query(sql);
      const rows = res.rows.slice(0, 15);
      console.log(`\n» ${label}\n  ${res.rows.length} рядк.: ${JSON.stringify(rows)}`);
    } catch (e) {
      console.log(`\n» ${label}\n  ПОМИЛКА: ${(e as Error).message}`);
    }
  }
  await db.close();
}
void main();

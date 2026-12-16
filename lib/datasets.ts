import "server-only";
import fs from "node:fs";
import path from "node:path";

export interface DictionaryColumn {
  name: string;
  type: string;
  description: string;
}

export interface DictionaryTable {
  table: string;
  title: string;
  grain: string;
  description: string;
  columns: DictionaryColumn[];
}

export interface DatasetStats {
  rows: Record<string, number>;
  bytes: Record<string, number>;
  period: { from: string; to: string };
  eventsFrom: string;
}

const SEED_DIR = path.join(process.cwd(), "data", "seed");

function readJson<T>(file: string): T {
  const full = path.join(SEED_DIR, file);
  if (!fs.existsSync(full)) {
    throw new Error(`[datasets] немає файлу data/seed/${file}. Запустіть «bun run dataset».`);
  }
  return JSON.parse(fs.readFileSync(full, "utf8")) as T;
}

export const getDictionary = () => readJson<DictionaryTable[]>("dictionary.json");
export const getStats = () => readJson<DatasetStats>("stats.json");

const PRIMARY_KEYS = new Set([
  "users.id",
  "products.id",
  "orders.id",
  "order_items.order_id",
  "order_items.product_id",
  "events.id",
  "subscriptions.id",
  "marketing_spend.date",
  "marketing_spend.channel",
  "ab_test_results.id",
  "employees.id",
]);

const FOREIGN_KEYS = new Set([
  "orders.user_id",
  "order_items.order_id",
  "order_items.product_id",
  "events.user_id",
  "events.product_id",
  "subscriptions.user_id",
  "ab_test_results.user_id",
  "employees.manager_id",
]);


export interface SchemaColumn {
  name: string;
  type: string;
  description: string;
  pk: boolean;
  fk: boolean;
}
export interface SchemaTable {
  name: string;
  title: string;
  grain: string;
  description: string;
  rows: number;
  columns: SchemaColumn[];
}
export interface SchemaRelation {
  from: { table: string; column: string };
  to: { table: string; column: string };
  label: string;
  /** fk — справжній зовнішній ключ; soft — зв’язок за значенням текстового поля без обмеження. */
  kind: "fk" | "soft";
}

const SCHEMA_RELATIONS: SchemaRelation[] = [
  { from: { table: "orders", column: "user_id" }, to: { table: "users", column: "id" }, label: "оформлює", kind: "fk" },
  { from: { table: "order_items", column: "order_id" }, to: { table: "orders", column: "id" }, label: "містить", kind: "fk" },
  { from: { table: "order_items", column: "product_id" }, to: { table: "products", column: "id" }, label: "входить до", kind: "fk" },
  { from: { table: "events", column: "user_id" }, to: { table: "users", column: "id" }, label: "породжує", kind: "fk" },
  { from: { table: "events", column: "product_id" }, to: { table: "products", column: "id" }, label: "у подіях", kind: "fk" },
  { from: { table: "subscriptions", column: "user_id" }, to: { table: "users", column: "id" }, label: "передплачує", kind: "fk" },
  { from: { table: "ab_test_results", column: "user_id" }, to: { table: "users", column: "id" }, label: "бере участь у", kind: "fk" },
  { from: { table: "employees", column: "manager_id" }, to: { table: "employees", column: "id" }, label: "керує", kind: "fk" },
  { from: { table: "marketing_spend", column: "channel" }, to: { table: "users", column: "acquisition_channel" }, label: "канал (за текстом)", kind: "soft" },
];

/** Модель схеми для інтерактивної діаграми: будується зі словника даних, щоб не розходитися зі схемою. */
export function buildSchemaModel(dictionary: DictionaryTable[], stats: DatasetStats) {
  const tables: SchemaTable[] = dictionary.map((t) => ({
    name: t.table,
    title: t.title,
    grain: t.grain,
    description: t.description,
    rows: stats.rows[t.table],
    columns: t.columns.map((c) => ({
      name: c.name,
      type: c.type,
      description: c.description,
      pk: PRIMARY_KEYS.has(`${t.table}.${c.name}`),
      fk: FOREIGN_KEYS.has(`${t.table}.${c.name}`),
    })),
  }));
  return { tables, relations: SCHEMA_RELATIONS };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} КБ`;
  return `${(bytes / 1024 / 1024).toFixed(1)} МБ`;
}

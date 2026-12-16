/** Розбір виводу EXPLAIN (ANALYZE, FORMAT JSON) для візуалізатора плану. */

export interface RawPlanNode {
  "Node Type": string;
  "Relation Name"?: string;
  "Index Name"?: string;
  Alias?: string;
  "Join Type"?: string;
  "Startup Cost"?: number;
  "Total Cost"?: number;
  "Plan Rows"?: number;
  "Actual Startup Time"?: number;
  "Actual Total Time"?: number;
  "Actual Rows"?: number;
  "Actual Loops"?: number;
  "Rows Removed by Filter"?: number;
  Filter?: string;
  "Index Cond"?: string;
  "Hash Cond"?: string;
  "Merge Cond"?: string;
  "Join Filter"?: string;
  "Sort Key"?: string[];
  "Group Key"?: string[];
  "Sort Method"?: string;
  Strategy?: string;
  Plans?: RawPlanNode[];
  [key: string]: unknown;
}

export interface ExplainRoot {
  Plan: RawPlanNode;
  "Planning Time"?: number;
  "Execution Time"?: number;
}

export type Severity = "normal" | "warm" | "hot";

export interface PlanNode {
  type: string;
  /** Що скануємо: таблиця або індекс. */
  target: string | null;
  details: { label: string; value: string }[];
  cost: number | null;
  estimatedRows: number | null;
  actualRows: number | null;
  loops: number;
  /** Повний час вузла разом із дочірніми, мс (з урахуванням кількості повторів). */
  totalMs: number | null;
  /** Власний час вузла без дочірніх, мс. */
  selfMs: number | null;
  /** Частка власного часу від загального часу виконання, 0…1. */
  share: number;
  severity: Severity;
  rowsRemoved: number | null;
  children: PlanNode[];
}

export interface ParsedPlan {
  root: PlanNode;
  planningMs: number | null;
  executionMs: number | null;
  nodes: PlanNode[];
}

const DETAIL_KEYS: [string, string][] = [
  ["Index Cond", "Умова індексу"],
  ["Hash Cond", "Умова з’єднання"],
  ["Merge Cond", "Умова з’єднання"],
  ["Join Filter", "Фільтр з’єднання"],
  ["Filter", "Фільтр"],
  ["Sort Key", "Ключ сортування"],
  ["Group Key", "Ключ групування"],
  ["Sort Method", "Метод сортування"],
];

function convert(raw: RawPlanNode): PlanNode {
  const loops = raw["Actual Loops"] ?? 1;
  const children = (raw.Plans ?? []).map(convert);
  const own = raw["Actual Total Time"];
  const totalMs = own === undefined ? null : own * loops;
  const childMs = children.reduce((n, c) => n + (c.totalMs ?? 0), 0);

  const target = raw["Index Name"] ? `індекс ${raw["Index Name"]}${raw["Relation Name"] ? ` по ${raw["Relation Name"]}` : ""}` : raw["Relation Name"] ? `таблиця ${raw["Relation Name"]}${raw.Alias && raw.Alias !== raw["Relation Name"] ? ` (${raw.Alias})` : ""}` : null;

  const details = DETAIL_KEYS.flatMap(([k, label]) => {
    const v = raw[k];
    if (v === undefined) return [];
    return [{ label, value: Array.isArray(v) ? v.join(", ") : String(v) }];
  });

  return {
    type: raw["Node Type"],
    target,
    details,
    cost: raw["Total Cost"] ?? null,
    estimatedRows: raw["Plan Rows"] ?? null,
    actualRows: raw["Actual Rows"] === undefined ? null : raw["Actual Rows"] * loops,
    loops,
    totalMs,
    selfMs: totalMs === null ? null : Math.max(0, totalMs - childMs),
    share: 0,
    severity: "normal",
    rowsRemoved: raw["Rows Removed by Filter"] === undefined ? null : raw["Rows Removed by Filter"] * loops,
    children,
  };
}

function flatten(node: PlanNode): PlanNode[] {
  return [node, ...node.children.flatMap(flatten)];
}

/** Приймає значення з комірки «QUERY PLAN» (масив з одного елемента) або сам об’єкт. */
export function parsePlan(input: unknown): ParsedPlan {
  const root = (Array.isArray(input) ? input[0] : input) as ExplainRoot | undefined;
  if (!root || typeof root !== "object" || !("Plan" in root)) throw new Error("Не вдалося розібрати план: очікувався результат EXPLAIN (FORMAT JSON).");

  const tree = convert(root.Plan);
  const nodes = flatten(tree);
  const total = root["Execution Time"] ?? tree.totalMs ?? 0;
  // Фарбувати «дорогі» вузли має сенс, коли є що порівнювати і час помітний: єдиний вузол на 0,1 мс — не проблема.
  const meaningful = nodes.length > 1 && total >= 1;
  for (const n of nodes) {
    n.share = total > 0 && n.selfMs !== null ? Math.min(1, n.selfMs / total) : 0;
    n.severity = !meaningful ? "normal" : n.share >= 0.4 ? "hot" : n.share >= 0.15 ? "warm" : "normal";
  }
  return { root: tree, planningMs: root["Planning Time"] ?? null, executionMs: root["Execution Time"] ?? null, nodes };
}

export interface Hint {
  level: "info" | "warn";
  text: string;
}

/** Прості евристики: на що звернути увагу в плані. */
export function analyzePlan(plan: ParsedPlan): Hint[] {
  const hints: Hint[] = [];
  const seqScans = plan.nodes.filter((n) => n.type === "Seq Scan");
  for (const n of seqScans) {
    const returned = n.actualRows ?? 0;
    const removed = n.rowsRemoved ?? 0;
    const scanned = returned + removed;
    if (n.details.some((d) => d.label === "Фільтр") && scanned >= 1000 && removed / scanned > 0.9) {
      hints.push({
        level: "warn",
        text: `Seq Scan по ${n.target ?? "таблиці"} прочитав ${scanned.toLocaleString("uk-UA")} рядків, а ${removed.toLocaleString("uk-UA")} з них відкинув фільтр (${Math.round((removed / scanned) * 100)}%). Індекс за стовпцем із фільтра, найімовірніше, прискорить запит.`,
      });
    }
  }
  for (const n of plan.nodes) {
    if (n.estimatedRows !== null && n.actualRows !== null && n.loops === 1) {
      const est = Math.max(n.estimatedRows, 1);
      const act = Math.max(n.actualRows, 1);
      if (Math.max(est / act, act / est) >= 10 && Math.max(est, act) >= 100) {
        hints.push({ level: "warn", text: `Вузол «${n.type}»: планувальник очікував ${n.estimatedRows.toLocaleString("uk-UA")} рядків, а вийшло ${n.actualRows.toLocaleString("uk-UA")}. Така помилка оцінки часто призводить до поганого вибору плану — допомагає ANALYZE таблиці.` });
        break;
      }
    }
  }
  const sorts = plan.nodes.filter((n) => n.type === "Sort" && (n.selfMs ?? 0) / Math.max(plan.executionMs ?? 1, 0.001) > 0.3);
  if (sorts.length > 0) hints.push({ level: "info", text: "Сортування займає помітну частку часу. Якщо ORDER BY збігається з індексом, PostgreSQL може обійтися без нього." });
  if (hints.length === 0 && seqScans.length > 0) hints.push({ level: "info", text: "Seq Scan — не завжди погано: для невеликих таблиць або коли потрібна більша частина рядків, він швидший за індекс." });
  return hints;
}

/** Коротке пояснення типів вузлів — спливає в інтерфейсі. */
export const NODE_HELP: Record<string, string> = {
  "Seq Scan": "Послідовне читання всієї таблиці рядок за рядком. Швидко для малих таблиць, дорого, якщо потрібна мала частка рядків.",
  "Index Scan": "Пошук рядків через індекс із подальшим читанням таблиці. Вигідний, коли умова відбирає малу частку рядків.",
  "Index Only Scan": "Усі потрібні дані беруться з індексу, у таблицю заглядати не потрібно.",
  "Bitmap Index Scan": "Будує за індексом «карту» відповідних сторінок таблиці.",
  "Bitmap Heap Scan": "Читає сторінки таблиці за картою з Bitmap Index Scan — золота середина між Seq і Index Scan.",
  "Hash Join": "З’єднання через хеш-таблицю: менша сторона хешується, велика переглядається. Добрий для великих наборів без сортування.",
  "Nested Loop": "Для кожного рядка однієї сторони шукаються пари на іншій. Чудово, якщо зовнішня сторона мала, а внутрішня — за індексом.",
  "Merge Join": "Злиття двох відсортованих наборів. Ефективний, якщо дані вже відсортовані.",
  Hash: "Будує хеш-таблицю для Hash Join.",
  Sort: "Сортування. Може використовувати диск, якщо бракує пам’яті.",
  Aggregate: "Обчислює агрегат без групування (наприклад, count(*)).",
  HashAggregate: "Групування через хеш-таблицю.",
  GroupAggregate: "Групування за вже відсортованим входом.",
  WindowAgg: "Обчислення віконних функцій.",
  Limit: "Зупиняє читання, щойно набрано потрібну кількість рядків.",
  Unique: "Прибирає дублікати за відсортованим входом.",
  Materialize: "Запам’ятовує результат, щоб не перераховувати при повторному зверненні.",
  "CTE Scan": "Читання результату CTE (WITH).",
  "Subquery Scan": "Читання результату підзапиту.",
  Result: "Вузол без таблиці: обчислює константи або вирази.",
  "Values Scan": "Читання набору VALUES.",
  "Function Scan": "Читання результату функції, наприклад generate_series.",
};

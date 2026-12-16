/**
 * Визначає, які можливості SQL використовує фрагмент коду і в якому уроці курсу вони вперше розбираються.
 * Потрібно для перевірки «в уроці лише пройдене»: приклад не повинен спиратися на те, що пояснюють пізніше.
 */

export interface FeatureHit {
  feature: string;
  /** Slug уроку, де можливість вводиться. */
  intro: string;
  label: string;
}

type Intro = string;

/** Назви функцій → урок, де вони вводяться. */
const FUNCTIONS: Record<Intro, string[]> = {
  "string-functions": ["lower", "upper", "length", "char_length", "substr", "substring", "position", "strpos", "replace", "trim", "btrim", "ltrim", "rtrim", "split_part", "concat", "concat_ws", "right", "initcap", "lpad", "rpad", "repeat", "reverse", "regexp_replace", "regexp_match", "regexp_matches", "regexp_split_to_table", "translate", "md5", "ascii", "chr", "format", "overlay", "starts_with", "left"],
  "numeric-functions": ["to_char", "round", "ceil", "ceiling", "floor", "trunc", "abs", "mod", "power", "sqrt", "sign", "greatest", "least", "div", "ln", "exp", "width_bucket", "random", "setseed", "log"],
  "date-time-functions": ["now", "current_timestamp", "date_trunc", "extract", "date_part", "age", "to_date", "to_timestamp", "make_date", "make_interval", "generate_series", "clock_timestamp", "isfinite", "justify_days", "localtimestamp"],
  "null-logic": ["coalesce", "nullif"],
  "data-types": ["cast", "pg_typeof"],
  "aggregate-functions": ["count", "sum", "avg", "min", "max", "string_agg", "bool_and", "bool_or", "every"],
  "statistical-aggregates": ["percentile_cont", "percentile_disc", "mode", "corr", "covar_pop", "covar_samp", "regr_slope", "regr_intercept", "regr_r2", "regr_count", "regr_avgx", "regr_avgy", "stddev", "stddev_samp", "stddev_pop", "variance", "var_pop", "var_samp"],
  "ranking-functions": ["row_number", "rank", "dense_rank", "ntile", "percent_rank", "cume_dist"],
  "offset-functions": ["lag", "lead"],
  "window-frames": ["first_value", "last_value", "nth_value"],
  "json-arrays": ["jsonb_array_elements", "jsonb_array_elements_text", "jsonb_each", "jsonb_each_text", "jsonb_object_keys", "jsonb_build_object", "jsonb_build_array", "jsonb_agg", "jsonb_object_agg", "jsonb_extract_path", "jsonb_extract_path_text", "jsonb_typeof", "jsonb_set", "jsonb_path_query", "jsonb_array_length", "jsonb_pretty", "jsonb_strip_nulls", "to_jsonb", "to_json", "json_agg", "json_build_object", "json_extract_path_text", "json_array_elements", "array_agg", "unnest", "array_length", "array_append", "array_remove", "array_cat", "array_position", "array_to_string", "string_to_array", "cardinality", "array_upper", "array_lower"],
};

const FN_TO_INTRO = new Map<string, Intro>();
for (const [intro, names] of Object.entries(FUNCTIONS)) for (const n of names) FN_TO_INTRO.set(n, intro);

/** Функції, які трапляються і як ключові слова, і як виклики: `left join` ≠ `left(…)`. */
const TOKEN_RE = /::|->>|->|#>>|#>|@>|<@|\?\||\?&|\|\||<>|<=|>=|!=|!~\*|!~|~\*|[a-z_][a-z0-9_]*|\d+(?:\.\d+)?|'str'|\$\$|[(),;=<>+\-*\/%~?:]/g;

export function clean(sql: string): string {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/--[^\n]*/g, " ")
    .replace(/\$\$[\s\S]*?\$\$/g, " $$ ")
    .replace(/E?'(?:[^']|'')*'/gi, " 'str' ")
    .toLowerCase();
}

type Ctx = "top" | "sub" | "over" | "within" | "filter" | "call" | "plain" | "cte" | "values";

export function detectFeatures(sql: string): FeatureHit[] {
  const tokens = clean(sql).match(TOKEN_RE) ?? [];
  const hits = new Map<string, FeatureHit>();
  const add = (feature: string, intro: Intro, label = feature) => {
    if (!hits.has(feature)) hits.set(feature, { feature, intro, label });
  };
  const stack: Ctx[] = ["top"];
  const cur = () => stack[stack.length - 1];
  const t = (i: number) => tokens[i] ?? "";

  for (let i = 0; i < tokens.length; i++) {
    const w = tokens[i];
    const prev = t(i - 1);
    const next = t(i + 1);

    if (w === "(") {
      let kind: Ctx = "plain";
      if (next === "select" || next === "with") kind = prev === "as" || prev === "materialized" ? "cte" : "sub";
      else if (prev === "over" || (prev === "as" && t(i - 3) === "window")) kind = "over";
      else if (prev === "group" && t(i - 2) === "within") kind = "within";
      else if (prev === "filter") kind = "filter";
      else if (prev === "values") kind = "values";
      else if (/^[a-z_]/.test(prev) && !["in", "on", "as", "and", "or", "not", "from", "join", "where", "by", "having", "when", "then", "else", "select", "using", "exists", "any", "all", "union", "all", "intersect", "except", "lateral", "set", "values", "into", "table", "index", "check", "key", "references", "unique", "between", "case", "end", "like", "over"].includes(prev)) kind = "call";
      if (kind === "sub" && prev !== "exists" && prev !== "lateral") add("subquery", "subqueries", "підзапит");
      if (prev === "exists") add("exists", "correlated-exists", "EXISTS");
      if (prev === "lateral") add("lateral", "lateral-join", "LATERAL");
      stack.push(kind);
      continue;
    }
    if (w === ")") {
      if (stack.length > 1) stack.pop();
      continue;
    }

    // функції (ім’я + «(»)
    if (next === "(" && FN_TO_INTRO.has(w)) {
      // left/right як ключові слова з’єднань: `left join`; тут наступний токен «(», отже це функція.
      add(`fn:${w}`, FN_TO_INTRO.get(w)!, `${w}()`);
    }
    if (w === "extract" && next === "(") add("fn:extract", "date-time-functions", "extract()");
    if (["current_date", "current_time", "current_timestamp", "localtimestamp"].includes(w)) add("fn:current_date", "date-time-functions", w);

    switch (w) {
      case "distinct":
        if (next === "on") add("distinct-on", "order-limit", "DISTINCT ON");
        else if (cur() === "call" && prev === "(") add("count-distinct", "aggregate-functions", "COUNT(DISTINCT …)");
        else add("distinct", "select-basics", "DISTINCT");
        break;
      case "as":
        if (!["cte"].includes(cur())) add("alias", "select-basics", "AS");
        break;
      case "where":
        add("where", "where-filtering", "WHERE");
        break;
      case "between":
      case "like":
      case "ilike":
        add(`kw:${w}`, "where-filtering", w.toUpperCase());
        break;
      case "in":
        add("kw:in", "where-filtering", "IN");
        break;
      case "is":
        if (next === "distinct") add("is-distinct-from", "null-logic", "IS DISTINCT FROM");
        else add("is-null", "where-filtering", "IS NULL");
        break;
      case "~":
      case "~*":
      case "!~":
      case "!~*":
        add("regex-op", "where-filtering", "оператор ~");
        break;
      case "||":
        add("concat-op", "select-basics", "||");
        break;
      case "%":
        add("modulo", "numeric-functions", "оператор %");
        break;
      case "::":
        add("cast-op", "data-types", "::");
        break;
      case "date":
      case "timestamp":
      case "timestamptz":
      case "interval":
      case "time":
        if (next === "'str'") add("typed-literal", "data-types", `${w} '…'`);
        break;
      case "case":
        add("case", "case-when", "CASE");
        break;
      case "filter":
        if (next === "(") add("filter", "conditional-aggregation", "FILTER (WHERE …)");
        break;
      case "group":
        if (next === "by") add("group-by", "group-by-having", "GROUP BY");
        break;
      case "having":
        add("having", "group-by-having", "HAVING");
        break;
      case "rollup":
      case "cube":
        add("rollup-cube", "rollup-cube-grouping-sets", w.toUpperCase());
        break;
      case "grouping":
        add("grouping-sets", "rollup-cube-grouping-sets", "GROUPING");
        break;
      case "within":
        if (next === "group") add("within-group", "statistical-aggregates", "WITHIN GROUP");
        break;
      case "join":
        add("join", "joins", "JOIN");
        break;
      case "natural":
        add("natural-join", "self-anti-joins", "NATURAL JOIN");
        break;
      case "union":
      case "intersect":
      case "except":
        add("set-op", "set-operations", w.toUpperCase());
        break;
      case "with":
        if (next === "recursive") add("recursive", "recursive-cte", "WITH RECURSIVE");
        else if (!["time", "ordinality", "check", "no", "data", "grant", "admin", "cascaded", "local", "timezone"].includes(next) && (t(i + 2) === "as" || t(i + 2) === "(" || t(i + 2) === "materialized")) add("cte", "cte", "WITH (CTE)");
        break;
      case "over":
        add("window", "window-functions-intro", "OVER");
        break;
      case "partition":
        add("partition-by", "window-functions-intro", "PARTITION BY");
        break;
      case "window":
        if (t(i + 2) === "as") add("window-clause", "window-functions-intro", "WINDOW");
        break;
      case "rows":
      case "range":
      case "groups":
        if (cur() === "over" && (next === "between" || next === "unbounded" || next === "current" || /^\d/.test(next))) add("frame", "window-frames", "рамка вікна");
        break;
      case "exclude":
        add("frame", "window-frames", "рамка вікна");
        break;
      case "order":
        if (next === "by") {
          if (cur() === "top" || cur() === "sub" || cur() === "cte") add("order-by", "order-limit", "ORDER BY");
          else if (cur() === "call") add("agg-order", "aggregate-functions", "ORDER BY всередині агрегату");
          // всередині OVER — частина віконної функції; всередині WITHIN GROUP — частина статистичного агрегату
        }
        break;
      case "limit":
      case "offset":
        add("limit", "order-limit", w.toUpperCase());
        break;
      case "fetch":
        if (next === "first" || next === "next") add("limit", "order-limit", "FETCH FIRST");
        break;
      case "nulls":
        if (next === "first" || next === "last") add("nulls-order", "order-limit", "NULLS FIRST/LAST");
        break;
      case "insert":
      case "update":
      case "delete":
      case "merge":
      case "truncate":
        add(`dml:${w}`, "dml", w.toUpperCase());
        break;
      case "returning":
        add("returning", "dml", "RETURNING");
        break;
      case "conflict":
        add("on-conflict", "dml", "ON CONFLICT");
        break;
      case "create":
        if (next === "table" || next === "temp" || next === "temporary" || next === "unlogged") add("create-table", "ddl-constraints", "CREATE TABLE");
        else if (next === "view" || next === "materialized" || next === "or") add("create-view", "views-transactions", "CREATE VIEW");
        else if (next === "index" || next === "unique") add("create-index", "indexes", "CREATE INDEX");
        else if (next === "function" || next === "procedure") add("create-function", "functions-style", "CREATE FUNCTION");
        break;
      case "alter":
      case "drop":
        if (next === "index") add("create-index", "indexes", "INDEX");
        else if (next === "view" || next === "materialized") add("create-view", "views-transactions", "VIEW");
        else if (next === "function" || next === "procedure") add("create-function", "functions-style", "FUNCTION");
        else add("ddl", "ddl-constraints", `${w.toUpperCase()} TABLE`);
        break;
      case "begin":
      case "commit":
      case "rollback":
      case "savepoint":
        add("transaction", "views-transactions", w.toUpperCase());
        break;
      case "explain":
        add("explain", "explain", "EXPLAIN");
        break;
      case "->":
      case "->>":
      case "#>":
      case "#>>":
      case "@>":
      case "<@":
      case "?|":
      case "?&":
        add("json-op", "json-arrays", w);
        break;
      case "?":
        add("json-op", "json-arrays", "?");
        break;
      case "array":
        if (next === "[" || next === "(") add("array", "json-arrays", "ARRAY");
        break;
      case "any":
      case "all":
        break;
      case "values":
        if (cur() !== "values") add("values", "cte", "VALUES");
        break;
      case "call":
        if (cur() === "top") add("create-function", "functions-style", "CALL");
        break;
      case "using":
        if (cur() === "top" && prev !== "using") add("join-using", "joins", "USING");
        break;
    }
  }
  return [...hits.values()];
}

/** Короткі ознаки за текстом підказок і пояснень: шукаємо SQL-слова в `зворотних лапках`. */
export function detectInlineCode(text: string): FeatureHit[] {
  const out = new Map<string, FeatureHit>();
  for (const m of text.matchAll(/`([^`\n]+)`/g)) {
    const code = m[1];
    if (!/^[A-Za-z_(:]/.test(code) && !/^[-#@~|<>?]/.test(code)) continue;
    // окремі ключові слова та виклики функцій — як міні-фрагмент SQL
    const probe = /^(WHERE|HAVING|JOIN|LIMIT|OFFSET|OVER|ORDER BY|GROUP BY|UNION|EXISTS|LATERAL|CASE|FILTER|COALESCE|NULLIF)\b/i.test(code) ? `select 1 ${code}` : /^[a-z_]+\(/i.test(code) || /::/.test(code) ? `select ${code}` : "";
    if (!probe) continue;
    for (const h of detectFeatures(probe)) out.set(h.feature, h);
  }
  return [...out.values()];
}

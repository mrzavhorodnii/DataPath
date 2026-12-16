/**
 * Таблиця відповідності «SQL ↔ Pandas ↔ Google Таблиці».
 *
 * 1. PAIRS — пари «SQL + Pandas», що запускаються: результати обох кодів звіряються в
 *    `bun run verify:exercises --python` (значення мають збігатися).
 * 2. SHEETS_ROWS — формули Google Таблиці в англійському записі.
 */

export interface RunnablePair {
  category: string;
  title: string;
  sql: string;
  pandas: string;
  datasets: string[];
}

export const PAIR_CATEGORIES = ["Вибір і фільтри", "Агрегація", "З’єднання", "Вікна, дати й рядки"] as const;

export const PAIRS: RunnablePair[] = [
  {
    category: "Вибір і фільтри",
    title: "SELECT, ORDER BY, LIMIT",
    datasets: ["users"],
    sql: `SELECT id, country, age
FROM users
ORDER BY id
LIMIT 5;`,
    pandas: `users.sort_values("id")[["id", "country", "age"]].head(5)`,
  },
  {
    category: "Вибір і фільтри",
    title: "WHERE з кількома умовами",
    datasets: ["orders"],
    sql: `SELECT count(*) AS n
FROM orders
WHERE status = 'completed' AND platform = 'ios';`,
    pandas: `((orders["status"] == "completed") & (orders["platform"] == "ios")).sum()`,
  },
  {
    category: "Вибір і фільтри",
    title: "IN → isin",
    datasets: ["products"],
    sql: `SELECT count(*) AS n
FROM products
WHERE category IN ('Книги', 'Дітям');`,
    pandas: `products["category"].isin(["Книги", "Дітям"]).sum()`,
  },
  {
    category: "Вибір і фільтри",
    title: "LIKE → str.startswith",
    datasets: ["users"],
    sql: `SELECT count(*) AS n
FROM users
WHERE lower(city) LIKE 'київ%';`,
    pandas: `users["city"].str.lower().str.startswith("київ", na=False).sum()`,
  },
  {
    category: "Вибір і фільтри",
    title: "BETWEEN → between",
    datasets: ["products"],
    sql: `SELECT count(*) AS n
FROM products
WHERE price BETWEEN 1000 AND 2000;`,
    pandas: `products["price"].between(1000, 2000).sum()`,
  },
  {
    category: "Вибір і фільтри",
    title: "IS NULL → isna",
    datasets: ["users"],
    sql: `SELECT count(*) AS n
FROM users
WHERE age IS NULL;`,
    pandas: `users["age"].isna().sum()`,
  },
  {
    category: "Вибір і фільтри",
    title: "ORDER BY DESC, LIMIT → sort_values, head",
    datasets: ["products"],
    sql: `SELECT name, price
FROM products
ORDER BY price DESC, id
LIMIT 3;`,
    pandas: `products.sort_values(["price", "id"], ascending=[False, True])[["name", "price"]].head(3).reset_index(drop=True)`,
  },
  {
    category: "Вибір і фільтри",
    title: "COUNT(DISTINCT) → nunique",
    datasets: ["orders"],
    sql: `SELECT count(DISTINCT user_id) AS buyers
FROM orders;`,
    pandas: `orders["user_id"].nunique()`,
  },
  {
    category: "Вибір і фільтри",
    title: "CASE WHEN → np.select",
    datasets: ["products"],
    sql: `SELECT CASE WHEN price >= 5000 THEN 'дорогі'
            WHEN price >= 1000 THEN 'середні'
            ELSE 'дешеві' END AS segment,
       count(*) AS n
FROM products
GROUP BY 1
ORDER BY 1;`,
    pandas: `import numpy as np

p = products["price"]
segment = np.select([p >= 5000, p >= 1000], ["дорогі", "середні"], default="дешеві")
pd.Series(segment).value_counts().sort_index().rename_axis("segment").reset_index(name="n")`,
  },
  {
    category: "Вибір і фільтри",
    title: "COALESCE → fillna",
    datasets: ["users"],
    sql: `SELECT round(avg(coalesce(age, 0)), 2) AS avg_age
FROM users;`,
    pandas: `round(users["age"].fillna(0).mean(), 2)`,
  },
  {
    category: "Агрегація",
    title: "COUNT, AVG, MAX",
    datasets: ["products"],
    sql: `SELECT count(*) AS n,
       round(avg(price), 2) AS avg_price,
       max(price) AS max_price
FROM products;`,
    pandas: `pd.DataFrame({
    "n": [len(products)],
    "avg_price": [round(products["price"].mean(), 2)],
    "max_price": [products["price"].max()],
})`,
  },
  {
    category: "Агрегація",
    title: "GROUP BY з кількома агрегатами",
    datasets: ["products"],
    sql: `SELECT category,
       count(*) AS n,
       round(avg(price), 0) AS avg_price
FROM products
GROUP BY category
ORDER BY category;`,
    pandas: `(products.groupby("category")
         .agg(n=("id", "size"), avg_price=("price", "mean"))
         .round({"avg_price": 0})
         .reset_index())`,
  },
  {
    category: "Агрегація",
    title: "HAVING → фільтр після агрегату",
    datasets: ["products"],
    sql: `SELECT category, count(*) AS n
FROM products
GROUP BY category
HAVING count(*) > 40
ORDER BY category;`,
    pandas: `g = products.groupby("category").size().reset_index(name="n")
g[g["n"] > 40].reset_index(drop=True)`,
  },
  {
    category: "Агрегація",
    title: "GROUP BY за двома стовпцями",
    datasets: ["orders"],
    sql: `SELECT platform, status, count(*) AS n
FROM orders
GROUP BY platform, status
ORDER BY platform, status;`,
    pandas: `orders.groupby(["platform", "status"], as_index=False).size().rename(columns={"size": "n"})`,
  },
  {
    category: "Агрегація",
    title: "COUNT(*) FILTER → pivot_table",
    datasets: ["orders"],
    sql: `SELECT platform,
       count(*) FILTER (WHERE status = 'completed') AS completed,
       count(*) FILTER (WHERE status = 'cancelled') AS cancelled
FROM orders
GROUP BY platform
ORDER BY platform;`,
    pandas: `t = orders.pivot_table(index="platform", columns="status", values="id", aggfunc="count", fill_value=0)
t[["completed", "cancelled"]].reset_index()`,
  },
  {
    category: "Агрегація",
    title: "percentile_cont → quantile",
    datasets: ["products"],
    sql: `SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY price) AS median_price
FROM products;`,
    pandas: `products["price"].median()`,
  },
  {
    category: "З’єднання",
    title: "JOIN + GROUP BY → merge + groupby",
    datasets: ["orders", "users"],
    sql: `SELECT u.country, count(*) AS orders
FROM orders o
JOIN users u ON u.id = o.user_id
WHERE o.status = 'completed'
GROUP BY u.country
ORDER BY orders DESC, u.country
LIMIT 3;`,
    pandas: `done = orders[orders["status"] == "completed"]
m = done.merge(users[["id", "country"]], left_on="user_id", right_on="id", suffixes=("", "_u"))
(m.groupby("country").size().reset_index(name="orders")
  .sort_values(["orders", "country"], ascending=[False, True]).head(3).reset_index(drop=True))`,
  },
  {
    category: "З’єднання",
    title: "LEFT JOIN … IS NULL → merge(indicator)",
    datasets: ["users", "orders"],
    sql: `SELECT count(*) AS n
FROM users u
LEFT JOIN orders o ON o.user_id = u.id
WHERE o.id IS NULL;`,
    pandas: `m = users.merge(orders[["user_id"]].drop_duplicates(), left_on="id", right_on="user_id", how="left", indicator=True)
(m["_merge"] == "left_only").sum()`,
  },
  {
    category: "З’єднання",
    title: "UNION ALL → concat",
    datasets: ["orders"],
    sql: `SELECT 'ios' AS platform, count(*) AS n FROM orders WHERE platform = 'ios'
UNION ALL
SELECT 'web', count(*) FROM orders WHERE platform = 'web';`,
    pandas: `parts = [pd.DataFrame({"platform": [p], "n": [(orders["platform"] == p).sum()]}) for p in ["ios", "web"]]
pd.concat(parts, ignore_index=True)`,
  },
  {
    category: "З’єднання",
    title: "CTE і агрегат над агрегатом",
    datasets: ["orders"],
    sql: `WITH per_user AS (
  SELECT user_id, count(*) AS n
  FROM orders
  WHERE status = 'completed'
  GROUP BY user_id
)
SELECT round(avg(n), 2) AS avg_orders
FROM per_user;`,
    pandas: `per_user = orders[orders["status"] == "completed"].groupby("user_id").size()
round(per_user.mean(), 2)`,
  },
  {
    category: "Вікна, дати й рядки",
    title: "to_char / date_trunc → dt.strftime",
    datasets: ["orders"],
    sql: `SELECT to_char(ordered_at, 'YYYY-MM') AS month, count(*) AS n
FROM orders
WHERE status = 'completed' AND ordered_at >= '2025-10-01'
GROUP BY 1
ORDER BY 1;`,
    pandas: `o = orders[(orders["status"] == "completed") & (orders["ordered_at"] >= "2025-10-01")]
o.groupby(o["ordered_at"].dt.strftime("%Y-%m")).size().rename_axis("month").reset_index(name="n")`,
  },
  {
    category: "Вікна, дати й рядки",
    title: "row_number() OVER → sort_values + groupby.head",
    datasets: ["products"],
    sql: `SELECT category, name, price
FROM (
  SELECT category, name, price,
         row_number() OVER (PARTITION BY category ORDER BY price DESC, id) AS rn
  FROM products
) t
WHERE rn = 1
ORDER BY category;`,
    pandas: `s = products.sort_values(["category", "price", "id"], ascending=[True, False, True])
s.groupby("category").head(1)[["category", "name", "price"]].sort_values("category").reset_index(drop=True)`,
  },
  {
    category: "Вікна, дати й рядки",
    title: "SUM() OVER (ORDER BY …) → cumsum",
    datasets: ["orders"],
    sql: `SELECT month, n, sum(n) OVER (ORDER BY month) AS running_total
FROM (
  SELECT to_char(ordered_at, 'YYYY-MM') AS month, count(*) AS n
  FROM orders
  WHERE status = 'completed' AND ordered_at >= '2025-07-01'
  GROUP BY 1
) t
ORDER BY month;`,
    pandas: `o = orders[(orders["status"] == "completed") & (orders["ordered_at"] >= "2025-07-01")]
m = o.groupby(o["ordered_at"].dt.strftime("%Y-%m")).size().rename_axis("month").reset_index(name="n")
m["running_total"] = m["n"].cumsum()
m`,
  },
  {
    category: "Вікна, дати й рядки",
    title: "LAG() → shift",
    datasets: ["orders"],
    sql: `SELECT month, n, lag(n) OVER (ORDER BY month) AS prev_n
FROM (
  SELECT to_char(ordered_at, 'YYYY-MM') AS month, count(*) AS n
  FROM orders
  WHERE status = 'completed' AND ordered_at >= '2025-07-01'
  GROUP BY 1
) t
ORDER BY month;`,
    pandas: `o = orders[(orders["status"] == "completed") & (orders["ordered_at"] >= "2025-07-01")]
m = o.groupby(o["ordered_at"].dt.strftime("%Y-%m")).size().rename_axis("month").reset_index(name="n")
m["prev_n"] = m["n"].shift(1)
m`,
  },
  {
    category: "Вікна, дати й рядки",
    title: "lower(trim()) → str.strip().str.lower()",
    datasets: ["users"],
    sql: `SELECT lower(trim(city)) AS city, count(*) AS n
FROM users
WHERE city IS NOT NULL
GROUP BY 1
ORDER BY n DESC, city
LIMIT 3;`,
    pandas: `c = users["city"].str.strip().str.lower()
(c.value_counts().rename_axis("city").reset_index(name="n")
  .sort_values(["n", "city"], ascending=[False, True]).head(3).reset_index(drop=True))`,
  },
];

export interface SheetsRow {
  op: string;
  sql: string;
  pandas: string;
  /** Формула в англійському записі. */
  sheets: string;
  note?: string;
}

export const SHEETS_ROWS: SheetsRow[] = [
  { op: "Сума", sql: "SUM(x)", pandas: "df['x'].sum()", sheets: "=SUM(B2:B100)" },
  { op: "Середнє", sql: "AVG(x)", pandas: "df['x'].mean()", sheets: "=AVERAGE(B2:B100)" },
  { op: "Медіана", sql: "percentile_cont(0.5)", pandas: "df['x'].median()", sheets: "=MEDIAN(B2:B100)" },
  { op: "Мінімум і максимум", sql: "MIN(x), MAX(x)", pandas: "df['x'].min(), df['x'].max()", sheets: "=MAX(B2:B100)" },
  { op: "Кількість непорожніх значень", sql: "COUNT(x)", pandas: "df['x'].count()", sheets: "=COUNTA(B2:B100)" },
  { op: "Кількість чисел", sql: "COUNT(x) для числового стовпця", pandas: "df['x'].count()", sheets: "=COUNT(B2:B100)" },
  { op: "Сума за умовою", sql: "SUM(x) FILTER (WHERE c = 'a')", pandas: "df.loc[df.c == 'a', 'x'].sum()", sheets: '=SUMIF(C2:C100,"a",B2:B100)' },
  { op: "Кількість за умовою", sql: "COUNT(*) FILTER (WHERE c = 'a')", pandas: "(df.c == 'a').sum()", sheets: '=COUNTIF(C2:C100,"a")' },
  { op: "Середнє за умовою", sql: "AVG(x) FILTER (WHERE c = 'a')", pandas: "df.loc[df.c == 'a', 'x'].mean()", sheets: '=AVERAGEIF(C2:C100,"a",B2:B100)' },
  { op: "Кілька умов", sql: "WHERE c = 'a' AND d > 5", pandas: "df[(df.c == 'a') & (df.d > 5)]", sheets: '=SUMIFS(B2:B100,C2:C100,"a",D2:D100,">5")' },
  { op: "CASE WHEN (2 гілки)", sql: "CASE WHEN x >= 5000 THEN 'великий' ELSE 'дрібний' END", pandas: "np.where(df.x >= 5000, 'великий', 'дрібний')", sheets: '=IF(B2>=5000,"великий","дрібний")' },
  { op: "CASE WHEN (багато гілок)", sql: "CASE WHEN … WHEN … ELSE … END", pandas: "np.select([c1, c2], [v1, v2], default=v3)", sheets: '=IFS(B2>=20000,"VIP",B2>=5000,"великий",TRUE,"дрібний")' },
  { op: "Заміна пропуску", sql: "COALESCE(x, 0)", pandas: "df['x'].fillna(0)", sheets: "=IF(ISBLANK(B2),0,B2)" },
  { op: "Обробка помилок", sql: "NULLIF(b, 0) / безпечне ділення", pandas: "df.a / df.b.replace(0, np.nan)", sheets: "=IFERROR(A2/B2,0)" },
  { op: "Належність до списку (IN)", sql: "x IN ('a', 'b')", pandas: "df.x.isin(['a', 'b'])", sheets: '=OR(A2="a",A2="b")' },
  { op: "Діапазон (BETWEEN)", sql: "x BETWEEN 1000 AND 2000", pandas: "df.x.between(1000, 2000)", sheets: "=AND(B2>=1000,B2<=2000)" },
  { op: "Пошук за шаблоном (LIKE)", sql: "city LIKE 'київ%'", pandas: "df.city.str.startswith('київ')", sheets: '=COUNTIF(A2:A100,"київ*")' },
  { op: "Приєднання довідника (JOIN)", sql: "LEFT JOIN dict d ON d.id = t.id", pandas: "t.merge(d, on='id', how='left')", sheets: "=VLOOKUP(A2,E2:F100,2,FALSE)" },
  { op: "Приєднання довідника (сучасний спосіб)", sql: "LEFT JOIN", pandas: "merge(how='left')", sheets: '=XLOOKUP(A2,E2:E100,F2:F100,"немає")' },
  { op: "Позиція та значення за індексом", sql: "—", pandas: "df.iloc[i], df.index.get_loc(v)", sheets: "=INDEX(B2:B100,MATCH(\"a\",A2:A100,0))" },
  { op: "Унікальні значення (DISTINCT)", sql: "SELECT DISTINCT x", pandas: "df['x'].drop_duplicates()", sheets: "=UNIQUE(A2:A100)" },
  { op: "Сортування (ORDER BY)", sql: "ORDER BY x DESC", pandas: "df.sort_values('x', ascending=False)", sheets: "=SORT(A2:B100,2,FALSE)" },
  { op: "Фільтр рядків (WHERE)", sql: "WHERE x > 1000", pandas: "df[df.x > 1000]", sheets: "=FILTER(A2:B100,B2:B100>1000)" },
  { op: "Накопичувальна сума", sql: "SUM(x) OVER (ORDER BY d)", pandas: "df['x'].cumsum()", sheets: "=SUM($B$2:B2)" },
  { op: "Різниця з попереднім рядком (LAG)", sql: "x - LAG(x) OVER (ORDER BY d)", pandas: "df['x'].diff()", sheets: "=B3-B2" },
  { op: "Ранг", sql: "RANK() OVER (ORDER BY x DESC)", pandas: "df['x'].rank(method='min', ascending=False)", sheets: "=RANK(B2,$B$2:$B$100,0)" },
  { op: "Перший день місяця", sql: "date_trunc('month', d)", pandas: "d.dt.to_period('M').dt.to_timestamp()", sheets: "=DATE(YEAR(A2),MONTH(A2),1)" },
  { op: "Різниця дат у днях", sql: "d2 - d1", pandas: "(d2 - d1).dt.days", sheets: "=B2-A2" },
  { op: "Перцентиль", sql: "percentile_cont(0.9)", pandas: "df['x'].quantile(0.9)", sheets: "=PERCENTILE(B2:B100,0.9)" },
  { op: "Очищення тексту", sql: "lower(trim(s))", pandas: "df.s.str.strip().str.lower()", sheets: "=LOWER(TRIM(A2))" },
  { op: "Склеювання рядків", sql: "a || ' ' || b", pandas: "df.a + ' ' + df.b", sheets: '=A2&" "&B2' },
  { op: "Довжина і підрядок", sql: "length(s), substr(s, 1, 3)", pandas: "df.s.str.len(), df.s.str[:3]", sheets: "=LEFT(A2,3)" },
  { op: "Заміна в тексті", sql: "replace(s, 'a', 'b')", pandas: "df.s.str.replace('a', 'b')", sheets: '=SUBSTITUTE(A2,"a","b")' },
  { op: "Округлення", sql: "round(x, 2)", pandas: "df['x'].round(2)", sheets: "=ROUND(B2,2)" },
  { op: "Групування і зведення", sql: "GROUP BY c", pandas: "df.groupby('c')['x'].sum()", sheets: "Зведена таблиця, QUERY або SUMIF" },
];

/** Додає `import pandas as pd` і `import numpy as np`, якщо код їх використовує без імпорту. */
export function withImports(code: string): string {
  let head = "";
  if (/\bpd\./.test(code) && !/import pandas/.test(code)) head += "import pandas as pd\n";
  if (/\bnp\./.test(code) && !/import numpy/.test(code)) head += "import numpy as np\n";
  return head ? `${head}${/^import /.test(code) ? "" : "\n"}${code}` : code;
}

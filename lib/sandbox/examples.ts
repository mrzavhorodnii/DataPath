/**
 * Приклади для вільних пісочниць. Чисті дані без React: їх же проганяє scripts/verify-exercises.ts,
 * щоб жоден приклад не зламався непомітно.
 */
import type { DatasetName } from "../sql/engine";

export const SQL_EXAMPLES: { title: string; dataset: DatasetName; writable?: boolean; code: string }[] = [
  { title: "Перші користувачі", dataset: "shopflow", code: "SELECT *\nFROM users\nORDER BY id\nLIMIT 10;" },
  {
    title: "Виручка за місяцями",
    dataset: "shopflow",
    code: `SELECT date_trunc('month', o.ordered_at)::date AS month,
       count(DISTINCT o.id)                           AS orders,
       round(sum(i.quantity * i.unit_price - i.discount)) AS revenue
FROM orders o
JOIN order_items i ON i.order_id = o.id
WHERE o.status = 'completed'
GROUP BY 1
ORDER BY 1;`,
  },
  {
    title: "Топ-3 товари в категорії",
    dataset: "shopflow",
    code: `WITH sales AS (
    SELECT p.category, p.name,
           sum(i.quantity * i.unit_price - i.discount) AS revenue
    FROM order_items i
    JOIN products p ON p.id = i.product_id
    GROUP BY p.category, p.name
)
SELECT category, name, round(revenue) AS revenue, rn
FROM (
    SELECT *, row_number() OVER (PARTITION BY category ORDER BY revenue DESC) AS rn
    FROM sales
) ranked
WHERE rn <= 3
ORDER BY category, rn;`,
  },
  {
    title: "JSONB у подіях",
    dataset: "shopflow",
    code: `SELECT properties->>'app_version' AS app_version,
       platform,
       count(*) AS opens
FROM events
WHERE event_type = 'app_open'
GROUP BY 1, 2
ORDER BY 1, 2;`,
  },
  {
    title: "Вибух рядків при JOIN (toy)",
    dataset: "toy",
    code: `-- У замовлення 5 дві позиції, тому воно трапляється двічі
SELECT o.id AS order_id, o.user_id, i.product_id, i.quantity
FROM orders o
JOIN order_items i ON i.order_id = o.id
ORDER BY o.id;`,
  },
  {
    title: "Змінювати дані (toy)",
    dataset: "toy",
    writable: true,
    code: `-- У цьому режимі у вас власна копія бази: можна змінювати, видаляти й створювати.
UPDATE users SET age = 30 WHERE id = 3;
INSERT INTO users (id, registered_at, country, acquisition_channel, device)
VALUES (7, now(), 'Україна', 'organic', 'web');
SELECT id, country, age FROM users ORDER BY id;`,
  },
];

export const PY_EXAMPLES: { title: string; datasets: string[]; code: string }[] = [
  {
    title: "Привіт, Python",
    datasets: [],
    code: `prices = [120, 450, 380, 90]
total = sum(prices)
print("Позицій:", len(prices))
print("Разом:", total)
{p: round(p / total * 100, 1) for p in prices}`,
  },
  {
    title: "Перший погляд на дані",
    datasets: ["users"],
    code: `users.info()
users.head()`,
  },
  {
    title: "Групування",
    datasets: ["orders"],
    code: `orders.groupby('status').size().reset_index(name='n')`,
  },
  {
    title: "Графік замовлень за місяцями",
    datasets: ["orders"],
    code: `import matplotlib.pyplot as plt

done = orders[orders['status'] == 'completed']
by_month = done.groupby(done['ordered_at'].dt.to_period('M')).size()

by_month.plot(kind='line', figsize=(8, 3.2), marker='o', title='Виконані замовлення за місяцями')
plt.ylabel('замовлень')
plt.tight_layout()
plt.show()`,
  },
];

const SALES = [
  ["Товар", "Категорія", "Ціна", "Кільк.", "Сума", "Частка"],
  ["Чай", "Напої", 120, 5, "=C2*D2", "=E2/$E$7"],
  ["Кава", "Напої", 450, 2, "=C3*D3", "=E3/$E$7"],
  ["Печиво", "Солодощі", 180, 4, "=C4*D4", "=E4/$E$7"],
  ["Шоколад", "Солодощі", 220, 3, "=C5*D5", "=E5/$E$7"],
  ["Цукор", "Бакалія", 90, 10, "=C6*D6", "=E6/$E$7"],
  ["Разом", null, null, "=SUM(D2:D6)", "=SUM(E2:E6)", "=SUM(F2:F6)"],
  [null, null, null, null, null, null],
  ["Напої", null, null, null, "=SUMIF($B$2:$B$6,A9,$E$2:$E$6)", null],
];

export const SHEETS_EXAMPLES: { title: string; data: (string | number | null)[][]; rows?: number; cols?: number; formats?: Record<string, "percent" | "money" | "int" | "fixed2">; readOnly?: string[] }[] = [
  { title: "Продажі, SUM і SUMIF", data: SALES, rows: 10, cols: 6, formats: { "C2:C6": "money", "E2:E9": "money", "F2:F7": "percent" }, readOnly: ["A1:F1"] },
  {
    title: "Пошук: VLOOKUP і INDEX/MATCH",
    rows: 8,
    cols: 6,
    data: [
      ["Код", "Назва", null, "Шукаємо код", "VLOOKUP", "INDEX+MATCH"],
      [101, "Чай", null, 103, "=VLOOKUP(D2,A2:B5,2,FALSE)", "=INDEX(B2:B5,MATCH(D2,A2:A5,0))"],
      [102, "Кава", null, 999, "=IFERROR(VLOOKUP(D3,A2:B5,2,FALSE),\"не знайдено\")", "=IFERROR(INDEX(B2:B5,MATCH(D3,A2:A5,0)),\"не знайдено\")"],
      [103, "Какао", null, null, null, null],
      [104, "Цукор", null, null, null, null],
    ],
  },
  {
    title: "Помилки та IFERROR",
    rows: 6,
    cols: 5,
    data: [
      ["Виручка", "Замовлення", "Середній чек", "Без помилки"],
      [10000, 4, "=A2/B2", "=IFERROR(A2/B2,0)"],
      [5000, 0, "=A3/B3", "=IFERROR(A3/B3,0)"],
      ["n/a", 3, "=A4/B4", "=IFERROR(A4/B4,\"перевірте дані\")"],
      [null, null, "=SUM(A2:A4)", null],
    ],
  },
];


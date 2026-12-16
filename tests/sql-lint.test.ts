import { test } from "node:test";
import assert from "node:assert/strict";
import { findWindowFilterIssues } from "../scripts/lib/sql-lint";

const monthly = `WITH monthly AS (SELECT date_trunc('month', ordered_at)::date AS month, count(*) AS n FROM orders GROUP BY 1)`;

test("фільтр за періодом в одному SELECT з вікном — помилка", () => {
  const issues = findWindowFilterIssues(`${monthly}
SELECT month, sum(n) OVER (ORDER BY month) AS total
FROM monthly
WHERE month >= '2025-01-01'
ORDER BY month;`);
  assert.equal(issues.length, 1);
  assert.equal(issues[0].column, "month");
});

test("вікно в CTE, фільтр ззовні — нормально", () => {
  assert.deepEqual(
    findWindowFilterIssues(`${monthly},
running AS (SELECT month, sum(n) OVER (ORDER BY month) AS total FROM monthly)
SELECT month, total FROM running WHERE month >= '2025-01-01' ORDER BY month;`),
    [],
  );
});

test("ловить вікно в підзапиті та іменоване вікно", () => {
  assert.equal(
    findWindowFilterIssues(`SELECT * FROM (SELECT day, avg(n) OVER (ORDER BY day ROWS BETWEEN 6 PRECEDING AND CURRENT ROW) AS ma FROM daily WHERE day BETWEEN '2025-03-07' AND '2025-03-14') t;`).length,
    1,
  );
  assert.equal(
    findWindowFilterIssues(`SELECT day, avg(n) OVER w FROM daily WHERE day >= '2025-03-01' WINDOW w AS (ORDER BY day ROWS 6 PRECEDING);`).length,
    1,
  );
});

test("фільтр за іншим стовпцем, розбиття за роком і позначка «навмисно» не вважаються помилкою", () => {
  assert.deepEqual(findWindowFilterIssues(`SELECT id, lag(ordered_at) OVER (PARTITION BY user_id ORDER BY ordered_at) FROM orders WHERE user_id = 1;`), []);
  assert.deepEqual(
    findWindowFilterIssues(`SELECT month, sum(r) OVER (PARTITION BY extract(year FROM month) ORDER BY month) FROM m WHERE month >= '2025-01-01';`),
    [],
  );
  assert.deepEqual(
    findWindowFilterIssues(`-- база індексу — січень 2025, фільтр до вікна навмисно
SELECT month, r / first_value(r) OVER (ORDER BY month) FROM m WHERE month >= '2025-01-01';`),
    [],
  );
});

test("рядки і коментарі не плутають розбір", () => {
  assert.deepEqual(findWindowFilterIssues(`SELECT 'WHERE month >= 1' AS s, sum(n) OVER (ORDER BY month) FROM m -- WHERE month >= 2
;`), []);
});

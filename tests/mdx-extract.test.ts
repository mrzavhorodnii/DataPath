import { test } from "node:test";
import assert from "node:assert/strict";
import { extractFlashcards, extractQuizzes, extractSandboxes } from "../scripts/lib/mdx-extract";

const SRC = `
Текст

<SqlSandbox
  dataset="toy"
  writable
  code={\`SELECT '{' || 1;
UPDATE users SET age = 2;\`}
/>

<SqlSandbox code={\`SELECT 1 /> 2\`} />

<ExplainVisualizer writable code={\`CREATE INDEX i ON t(a);
SELECT * FROM t;\`} />

<PythonSandbox datasets={["orders"]} code={\`orders.head()\`} />

<Quiz id="q1" questions={[
  { question: "Що таке {}?", options: ["a", "b"], answer: 1, explanation: "тому" },
  { question: "Кілька", options: ["a", "b", "c"], answer: [0, 2], explanation: "ще" },
]} />

<Flashcards id="f" cards={[{ front: "A", back: "B" }]} />
`;

test("знаходить пісочниці з їхніми атрибутами", () => {
  const found = extractSandboxes(SRC);
  assert.equal(found.length, 4);
  const sql = found.filter((f) => f.kind === "SqlSandbox");
  assert.equal(sql[0].dataset, "toy");
  assert.equal(sql[0].writable, true);
  assert.match(sql[0].code, /UPDATE users/);
  assert.equal(sql[1].writable, false);
  assert.equal(sql[1].dataset, "shopflow");
  assert.equal(sql[1].code, "SELECT 1 /> 2");
  assert.equal(found.find((f) => f.kind === "ExplainVisualizer")!.writable, true);
  assert.deepEqual(found.find((f) => f.kind === "PythonSandbox")!.datasets, ["orders"]);
});

test("читає квізи і картки", () => {
  const quizzes = extractQuizzes(SRC);
  assert.equal(quizzes.length, 1);
  assert.equal(quizzes[0].id, "q1");
  assert.equal(quizzes[0].questions.length, 2);
  assert.deepEqual(quizzes[0].questions[1].answer, [0, 2]);
  assert.equal(extractFlashcards(SRC)[0].cards[0].front, "A");
});

test("MetricsSandbox підтримує compare={false} і dataset", () => {
  const mdx = `
<MetricsSandbox
  title="Парний"
  datasets={["orders"]}
  sql={\`SELECT 1 AS x;\`}
  python={\`import pandas as pd\npd.DataFrame({"x": [1]})\`}
/>
<MetricsSandbox
  title="Графік"
  compare={false}
  dataset="empty"
  datasets={[]}
  sql={\`SELECT 1 AS x;\`}
  python={\`print(1)\`}
/>
`;
  const found = extractSandboxes(mdx);
  assert.equal(found.length, 4);
  assert.equal(found[0].pair, true);
  assert.equal(found[1].pair, true);
  assert.equal(found[2].pair, false);
  assert.equal(found[2].dataset, "empty");
  assert.equal(found[3].pair, false);
});


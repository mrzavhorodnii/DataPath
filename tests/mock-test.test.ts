import { test } from "node:test";
import assert from "node:assert/strict";
import type { Exercise } from "../lib/exercises/types";
import { MOCK_VARIANTS, SECTION_WEIGHT, drawMockTest, totalScore, type MockArea, type MockCatalog, type MockQuestion } from "../lib/progress/mock-test";

const AREAS: MockArea[] = ["sql", "python", "stats", "metrics", "excel"];

function makeCatalog(): MockCatalog {
  const questions: MockQuestion[] = [];
  for (const area of AREAS) {
    for (let i = 0; i < 12; i++) {
      questions.push({
        id: `${area}/l#q:${i}`,
        area,
        level: (i % 3) + 1,
        question: "?",
        options: ["a", "b"],
        answer: 0,
        explanation: "—",
        lessonTitle: area,
        href: `/${area}`,
      });
    }
  }
  return {
    questions,
    cases: [
      { id: "j", variant: "junior", title: "J", prompt: "", rubric: ["a"], answer: "" },
      { id: "m", variant: "middle", title: "M", prompt: "", rubric: ["a"], answer: "" },
    ],
  };
}

function makeTasks(type: "sql" | "python"): Exercise[] {
  return [1, 2, 3].flatMap((level) =>
    [0, 1, 2].map((n) => ({ id: `${type}-${level}-${n}`, type, level, interview: true }) as unknown as Exercise),
  );
}

test("варіант Junior: 15 питань за квотами, питання до рівня 2, завдання потрібних рівнів", () => {
  const draw = drawMockTest("junior", makeCatalog(), { sql: makeTasks("sql"), python: makeTasks("python") }, () => false);
  assert.equal(draw.questions.length, 15);
  for (const area of AREAS) assert.equal(draw.questions.filter((q) => q.area === area).length, MOCK_VARIANTS.junior.quota[area]);
  assert.ok(draw.questions.every((q) => q.level <= 2));
  assert.deepEqual(draw.sql.map((e) => e.level), [1, 2, 2]);
  assert.deepEqual(draw.pandas.map((e) => e.level), [1, 2]);
  assert.equal(new Set(draw.sql.map((e) => e.id)).size, 3);
  assert.equal(draw.case.variant, "junior");
});

test("спочатку беруться завдання, за які ще не бралися", () => {
  const tried = (id: string) => !id.endsWith("-2");
  const draw = drawMockTest("middle", makeCatalog(), { sql: makeTasks("sql"), python: makeTasks("python") }, tried);
  assert.equal(draw.sql[0].id, "sql-2-2");
  assert.equal(draw.sql.filter((e) => e.id === "sql-3-2").length, 1);
  assert.equal(draw.pandas[1].id, "python-3-2");
});

test("підсумок — зважена сума розділів", () => {
  const weights = Object.values(SECTION_WEIGHT).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(weights - 1) < 1e-9);
  assert.equal(totalScore({ mcq: 1, sql: 1, pandas: 1, case: 1 }), weights);
  assert.ok(Math.abs(totalScore({ mcq: 1, sql: 0, pandas: 0, case: 0 }) - SECTION_WEIGHT.mcq) < 1e-9);
});

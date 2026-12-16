import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { useProgress, validateImport } from "../lib/progress/store";

const state = () => useProgress.getState();

beforeEach(() => state().reset());

test("ідеальне повторне проходження квізу гасить його помилки", () => {
  state().recordQuiz("sql/select#q", "sql/select", 0, 5);
  assert.equal(state().mistakes["sql/select"], 5);
  state().recordQuiz("sql/select#q", "sql/select", 5, 5);
  assert.equal(state().mistakes["sql/select"], undefined);
});

test("розв’язок однієї задачі не гасить помилки іншої задачі й квізу того самого уроку", () => {
  state().recordQuiz("sql/joins#q", "sql/joins", 3, 5);
  state().recordExercise("ex-a", "sql/joins", 1, false);
  state().recordExercise("ex-b", "sql/joins", 1, true);
  assert.equal(state().mistakes["sql/joins"], 3);
  // Повторний запуск розв’язаної задачі нічого не віднімає.
  state().recordExercise("ex-b", "sql/joins", 1, true);
  assert.equal(state().mistakes["sql/joins"], 3);
  state().recordExercise("ex-a", "sql/joins", 1, true);
  assert.equal(state().mistakes["sql/joins"], 2);
});

test("невдалі спроби задачі накопичуються, розв’язок їх обнуляє", () => {
  state().recordExercise("ex-a", "sql/where", 1, false);
  state().recordExercise("ex-a", "sql/where", 1, false);
  assert.equal(state().mistakes["sql/where"], 2);
  state().recordExercise("ex-a", "sql/where", 1, true);
  assert.equal(state().mistakes["sql/where"], undefined);
  // Після розв’язання невдалі запуски не повертають задачу в «Варто повторити».
  state().recordExercise("ex-a", "sql/where", 1, false);
  assert.equal(state().mistakes["sql/where"], undefined);
});

test("імпорт відхиляє биті значення всередині полів", () => {
  const wrap = (data: unknown) => ({ version: 1, data });
  assert.equal(typeof validateImport(wrap({ exercises: { "sql-1": null } })), "string");
  assert.equal(typeof validateImport(wrap({ quizzes: { "sql/select": { best: "5" } } })), "string");
  assert.equal(typeof validateImport(wrap({ cards: { c1: { box: 1, due: "bad" } } })), "string");
  assert.equal(typeof validateImport(wrap({ mistakes: { "sql/select": Number.NaN } })), "string");
});

test("експорт завантажується назад без втрат", () => {
  state().completeLesson("sql/select");
  state().recordQuiz("sql/select#q", "sql/select", 4, 5);
  state().recordExercise("ex-a", "sql/select", 2, true);
  state().reviewCard("sql/select#cards:0", true);
  state().setNote("sql/select", "нотатка");
  const exported = JSON.parse(state().exportData());
  const imported = validateImport(exported);
  assert.equal(typeof imported, "object");
  assert.deepEqual(imported, exported.data);
});

test("оцінки банку питань, чек-листи і пробні тести потрапляють в експорт і перевіряються під час імпорту", () => {
  state().setInterviewVerdict("sql-1", "known");
  state().toggleChecklist("junior:0:1");
  state().recordMockTest("junior", 0.6, { sql: 0.5, theory: 0.7 });
  state().recordMockTest("junior", 0.4, { sql: 0.3, theory: 0.5 });
  assert.equal(state().mockTests.junior.best, 0.6);
  assert.equal(state().mockTests.junior.attempts.length, 2);
  const exported = JSON.parse(state().exportData());
  assert.deepEqual(validateImport(exported), exported.data);
  const wrap = (data: unknown) => ({ version: 1, data });
  assert.equal(typeof validateImport(wrap({ interview: { q: "maybe" } })), "string");
  assert.equal(typeof validateImport(wrap({ checklist: { k: 1 } })), "string");
  assert.equal(typeof validateImport(wrap({ mockTests: { junior: { best: 2, attempts: [] } } })), "string");
});

test("прогрес уроку, що переїхав на нову адресу, переноситься під час імпорту", () => {
  const data = {
    completed: { "sql/ab-testing": 1 },
    quizzes: { "sql/ab-testing#ab": { best: 3, total: 4, attempts: 1 } },
    awarded: { "lesson:sql/ab-testing": 50, "quiz:sql/ab-testing#ab": 30 },
    bookmarks: ["sql/ab-testing", "sql/joins"],
    misses: { "quiz:sql/ab-testing#ab": { lesson: "sql/ab-testing", count: 1 } },
    mistakes: { "sql/ab-testing": 1 },
  };
  const imported = validateImport({ version: 1, data }) as Exclude<ReturnType<typeof validateImport>, string>;
  assert.equal(typeof imported, "object");
  assert.deepEqual(Object.keys(imported.completed), ["statistics/ab-sql"]);
  assert.deepEqual(Object.keys(imported.quizzes), ["statistics/ab-sql#ab"]);
  assert.equal(imported.misses["quiz:statistics/ab-sql#ab"].lesson, "statistics/ab-sql");
  assert.equal(imported.mistakes["statistics/ab-sql"], 1);
});

test("поля старого цільового плану і вибору BI під час імпорту відкидаються", () => {
  const old = { version: 1, data: { goal: { months: 3 }, bi: "legacy", xp: 5, extras: false, bookmarks: [], activity: {}, awarded: {} } };
  const imported = validateImport(old);
  assert.notEqual(typeof imported, "string");
  assert.deepEqual(imported, validateImport({ version: 1, data: {} }));
});

test("відсоток залежить лише від пройдених уроків чинної програми", async () => {
  const { lessonProgress } = await import("../lib/progress/completion");
  const ids = ["sql/joins", "python/files", "pandas/merge"];
  const progress = () => lessonProgress(ids, state().completed);
  state().completeLesson("removed/old");
  state().recordQuiz("sql/joins#q", "sql/joins", 5, 5);
  state().recordExercise("example", "python/files", 3, true);
  assert.equal(progress().pct, 0);
  ids.forEach((id) => state().completeLesson(id));
  assert.deepEqual(progress(), { done: 3, total: 3, pct: 100 });
  state().uncompleteLesson(ids[2]);
  assert.equal(progress().pct, 67);
  assert.equal(lessonProgress([], state().completed).pct, 0);
});

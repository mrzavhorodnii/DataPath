import { test } from "node:test";
import assert from "node:assert/strict";
import { getAllLessons, getLesson } from "../lib/content";
import { getAllExercises } from "../lib/exercises/load";
import { hasDualMode, toPythonExercise, toSqlExercise, type PythonExerciseData, type SqlExerciseData } from "../lib/exercises/types";
import { extractSandboxes, findTags } from "../scripts/lib/mdx-extract";

test("toSqlExercise і toPythonExercise коректно розгортають двомовні завдання", () => {
  const pyPrimary: PythonExerciseData = {
    id: "demo-py",
    type: "python",
    level: 2,
    topic: "Статистика",
    title: "Демо",
    statement: "Умова Python",
    datasets: ["orders"],
    starter: "result = 0",
    solution: "result = 1",
    hints: ["Підказка Python 1", "Підказка Python 2", "Підказка Python 3"],
    explanation: "Пояснення",
    sql: {
      dataset: "shopflow",
      statement: "Умова SQL",
      starter: "SELECT 0;",
      solution: "SELECT 1;",
      hints: ["Підказка SQL 1", "Підказка SQL 2", "Підказка SQL 3"],
      ordered: true,
    },
  };

  assert.equal(hasDualMode(pyPrimary), true);
  if (!hasDualMode(pyPrimary)) throw new Error("expected dual");
  assert.equal(toPythonExercise(pyPrimary), pyPrimary);

  const asSql = toSqlExercise(pyPrimary);
  assert.equal(asSql.id, "demo-py");
  assert.equal(asSql.type, "sql");
  assert.equal(asSql.dataset, "shopflow");
  assert.equal(asSql.statement, "Умова SQL");
  assert.equal(asSql.solution, "SELECT 1;");
  assert.equal(asSql.ordered, true);
  assert.equal(asSql.explanation, "Пояснення");

  const sqlPrimary: SqlExerciseData = {
    id: "demo-sql",
    type: "sql",
    level: 2,
    topic: "Метрики",
    title: "Демо SQL",
    statement: "Умова SQL",
    dataset: "shopflow",
    starter: "SELECT 0;",
    solution: "SELECT 1;",
    hints: ["Підказка SQL 1", "Підказка SQL 2", "Підказка SQL 3"],
    explanation: "Пояснення SQL",
    python: {
      datasets: ["orders"],
      statement: "Умова Python",
      starter: "result = 0",
      solution: "result = 1",
      hints: ["Підказка Python 1", "Підказка Python 2", "Підказка Python 3"],
      ordered: false,
    },
  };

  assert.equal(hasDualMode(sqlPrimary), true);
  if (!hasDualMode(sqlPrimary)) throw new Error("expected dual");
  assert.equal(toSqlExercise(sqlPrimary), sqlPrimary);

  const asPy = toPythonExercise(sqlPrimary);
  assert.equal(asPy.id, "demo-sql");
  assert.equal(asPy.type, "python");
  assert.deepEqual(asPy.datasets, ["orders"]);
  assert.equal(asPy.statement, "Умова Python");
  assert.equal(asPy.solution, "result = 1");
  assert.equal(asPy.ordered, false);
  assert.equal(asPy.explanation, "Пояснення SQL");

  const singleOnly: PythonExerciseData = { ...pyPrimary, sql: undefined };
  assert.equal(hasDualMode(singleOnly), false);
});

test("усі приклади і вправи в курсах statistics та metrics підтримують вибір Pandas / PostgreSQL", () => {
  const allExercises = getAllExercises();
  const dualModules = ["statistics", "metrics"] as const;

  for (const mod of dualModules) {
    const lessons = getAllLessons().filter((l) => l.module === mod);
    assert.ok(lessons.length > 0, `модуль ${mod} має містити уроки`);

    for (const meta of lessons) {
      const lesson = getLesson(meta.module, meta.slug);
      assert.ok(lesson, `урок ${meta.id} має завантажуватися`);

      const strayPy = findTags(lesson.source, "PythonSandbox");
      const straySql = findTags(lesson.source, "SqlSandbox");
      assert.equal(strayPy.length, 0, `${meta.id}: залишився одиночний <PythonSandbox>`);
      assert.equal(straySql.length, 0, `${meta.id}: залишився одиночний <SqlSandbox>`);

      const dualBoxes = findTags(lesson.source, "MetricsSandbox");
      const extracted = extractSandboxes(lesson.source);
      assert.equal(
        extracted.length,
        dualBoxes.length * 2,
        `${meta.id}: кожен <MetricsSandbox> має містити обидва атрибути sql і python`,
      );

      const exTags = [...findTags(lesson.source, "PandasExercise"), ...findTags(lesson.source, "SqlExercise")];
      for (const tag of exTags) {
        const id = /\bid="([^"]+)"/.exec(tag.attrs)?.[1];
        assert.ok(id, `${meta.id}:${tag.line}: вправа без id`);
        const ex = allExercises.get(id);
        assert.ok(ex, `${meta.id}:${tag.line}: не знайдено завдання ${id}`);
        assert.equal(hasDualMode(ex), true, `${meta.id}: завдання ${id} не має двомовного варіанта`);
      }
    }
  }
});

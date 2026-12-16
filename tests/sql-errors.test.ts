import { test } from "node:test";
import assert from "node:assert/strict";
import { locateError, translateSqlError } from "../lib/sql/errors";

const tr = (message: string, extra = {}) => translateSqlError({ message, ...extra });

test("основні помилки перекладаються", () => {
  assert.match(tr('relation "usres" does not exist').message, /usres/);
  assert.equal(tr('relation "usres" does not exist').title, "Таблицю не знайдено");
  assert.equal(tr('column "agee" does not exist').title, "Стовпець не знайдено");
  assert.match(tr('column "agee" does not exist', { hint: 'Perhaps you meant to reference the column "users.age".' }).message, /users\.age/);
  assert.equal(tr('syntax error at or near "FORM"').title, "Синтаксична помилка");
  assert.match(tr('syntax error at or near "FORM"').message, /FORM/);
  assert.equal(tr("division by zero").title, "Ділення на нуль");
  assert.match(tr('column "u.country" must appear in the GROUP BY clause or be used in an aggregate function').message, /GROUP BY/);
  assert.equal(tr("aggregate functions are not allowed in WHERE").title, "Агрегат у WHERE");
  assert.equal(tr('column reference "id" is ambiguous').title, "Неоднозначний стовпець");
  assert.equal(tr("cannot execute INSERT in a read-only transaction").title, "База лише для читання");
  assert.equal(tr('invalid input syntax for type integer: "abc"').title, "Неправильне значення для типу");
  assert.equal(tr("more than one row returned by a subquery used as an expression").title, "Підзапит повернув більше одного рядка");
});

test("невідома помилка зберігає оригінал", () => {
  const r = tr("something very strange");
  assert.equal(r.title, "Помилка PostgreSQL");
  assert.equal(r.original, "something very strange");
});

test("позиція помилки перетворюється на рядок і стовпець", () => {
  const sql = "SELECT *\nFROM users\nWHERE x FORM y";
  const pos = sql.indexOf("FORM") + 1;
  assert.deepEqual(locateError(sql, pos), { line: 3, column: 9 });
  assert.equal(locateError(sql, undefined), null);
  assert.equal(locateError(sql, 9999), null);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { fromCanonical, fromEngineFormula, localizeError, toCanonical, toEngineFormula, translateFormula } from "../lib/excel/formula";

test("англійська формула → російська", () => {
  assert.equal(translateFormula("=SUM(A1:A3)", "en", "ru"), "=СУММ(A1:A3)");
  assert.equal(translateFormula("=IF(A1>0,SUM(B1:B3),0)", "en", "ru"), "=ЕСЛИ(A1>0;СУММ(B1:B3);0)");
  assert.equal(translateFormula("=VLOOKUP(A2,D1:E9,2,FALSE)", "en", "ru"), "=ВПР(A2;D1:E9;2;ЛОЖЬ)");
  assert.equal(translateFormula("=SUMIFS(C:C,A:A,\"x\")", "en", "ru"), "=СУММЕСЛИМН(C:C;A:A;\"x\")");
});

test("російська формула → англійська", () => {
  assert.equal(translateFormula("=СУММ(A1:A3)", "ru", "en"), "=SUM(A1:A3)");
  assert.equal(translateFormula("=ЕСЛИ(A1>0;СУММ(B1:B3);0)", "ru", "en"), "=IF(A1>0,SUM(B1:B3),0)");
  assert.equal(translateFormula("=ЕСЛИОШИБКА(A1/B1;0)", "ru", "en"), "=IFERROR(A1/B1,0)");
  assert.equal(translateFormula("=ПРОСМОТРX(A1;B:B;C:C)", "ru", "en"), "=XLOOKUP(A1,B:B,C:C)");
  assert.equal(translateFormula("=ПРОСМОТРХ(A1;B:B;C:C)", "ru", "en"), "=XLOOKUP(A1,B:B,C:C)");
  assert.equal(translateFormula("=ВПР(A2;D1:E9;2;ЛОЖЬ)", "ru", "en"), "=VLOOKUP(A2,D1:E9,2,FALSE)");
});

test("десяткові роздільники і рядки", () => {
  assert.equal(translateFormula("=ROUND(A1*1.5,2)", "en", "ru"), "=ОКРУГЛ(A1*1,5;2)");
  assert.equal(translateFormula("=ОКРУГЛ(A1*1,5;2)", "ru", "en"), "=ROUND(A1*1.5,2)");
  // Усередині рядка нічого не змінюється.
  assert.equal(translateFormula('=CONCAT("a,b; 1.5 SUM(",A1)', "en", "ru"), '=СЦЕП("a,b; 1.5 SUM(";A1)');
  assert.equal(translateFormula('=IF(A1="да";1;2)', "ru", "en"), '=IF(A1="да",1,2)');
});

test("посилання і не-формули лишаються незмінними", () => {
  assert.equal(translateFormula("=A1+B2*$C$3", "en", "ru"), "=A1+B2*$C$3");
  assert.equal(translateFormula("просто текст, 1.5", "en", "ru"), "просто текст, 1.5");
  assert.equal(translateFormula("=SUM(A1)", "en", "en"), "=SUM(A1)");
});

test("ввід користувача нормалізується", () => {
  assert.equal(toCanonical("=СУММ(A1;B1)", "ru"), "=SUM(A1,B1)");
  assert.equal(toCanonical("1,5", "ru"), "1.5");
  assert.equal(toCanonical("12,5%", "ru"), "12.5%");
  assert.equal(toCanonical("Привет, мир", "ru"), "Привет, мир");
  assert.equal(fromCanonical("=AVERAGE(A1:A3)", "ru"), "=СРЗНАЧ(A1:A3)");
});

test("помилки локалізуються", () => {
  assert.equal(localizeError("#DIV/0!", "ru"), "#ДЕЛ/0!");
  assert.equal(localizeError("#N/A", "ru"), "#Н/Д");
  assert.equal(localizeError("#NAME?", "ru"), "#ИМЯ?");
  assert.equal(localizeError("#VALUE!", "en"), "#VALUE!");
});

test("переклад туди і назад повертає вихідну формулу", () => {
  for (const f of ["=SUMIFS(C2:C9,A2:A9,\"x\",B2:B9,\">=\"&10)", "=IFERROR(VLOOKUP(A1,E:F,2,FALSE),\"нет\")", "=INDEX(B:B,MATCH(A1,A:A,0))"]) {
    assert.equal(translateFormula(translateFormula(f, "en", "ru"), "ru", "en"), f);
  }
});

test("TRUE і FALSE без дужок розуміє рушій", () => {
  assert.equal(toEngineFormula("=VLOOKUP(A1,B:C,2,FALSE)"), "=VLOOKUP(A1,B:C,2,FALSE())");
  assert.equal(toEngineFormula("=IF(A1,TRUE,false)"), "=IF(A1,TRUE(),FALSE())");
  assert.equal(toEngineFormula('=IF(A1="TRUE",1,0)'), '=IF(A1="TRUE",1,0)');
  assert.equal(toEngineFormula("=TRUE()"), "=TRUE()");
  assert.equal(fromEngineFormula("=VLOOKUP(A1,B:C,2,FALSE())"), "=VLOOKUP(A1,B:C,2,FALSE)");
  assert.equal(fromEngineFormula('=IF(A1="TRUE()",1,0)'), '=IF(A1="TRUE()",1,0)');
});

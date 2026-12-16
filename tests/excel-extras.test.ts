import { test } from "node:test";
import assert from "node:assert/strict";
import { Sheet, parseA1, type CellValue } from "../lib/excel/engine";
import { toCanonical } from "../lib/excel/formula";
import { rewriteFormula } from "../lib/excel/rewrite";

const DATA: (string | number | null)[][] = [
  ["Товар", "Категория", "Цена", "Кол-во"],
  ["Чай", "Напитки", 120, 3],
  ["Кофе", "Напитки", 450, 1],
  ["Печенье", "Еда", 150, 4],
  ["Мёд", "Еда", 610, 2],
  ["Сахар", "Еда", 90, 5],
];

function calc(formula: string, at = "H1"): CellValue {
  const s = new Sheet(DATA, { rows: 20, cols: 12 });
  s.set(parseA1(at)!, formula);
  const v = s.value(parseA1(at)!);
  s.destroy();
  return v;
}
function column(formula: string, at: string, len: number) {
  const s = new Sheet(DATA, { rows: 20, cols: 12 });
  const ref = parseA1(at)!;
  s.set(ref, formula);
  const out = Array.from({ length: len }, (_, i) => s.value({ col: ref.col, row: ref.row + i }));
  s.destroy();
  return out;
}
function row(formula: string, at: string, len: number) {
  const s = new Sheet(DATA, { rows: 20, cols: 12 });
  const ref = parseA1(at)!;
  s.set(ref, formula);
  const out = Array.from({ length: len }, (_, i) => s.value({ col: ref.col + i, row: ref.row }));
  s.destroy();
  return out;
}

test("AVERAGEIFS, AGGREGATE, XMATCH", () => {
  assert.equal(calc('=AVERAGEIFS(C2:C6,B2:B6,"Еда",C2:C6,">100")'), 380);
  assert.equal(calc("=AGGREGATE(9,6,C2:C6)"), 1420);
  assert.equal(calc("=AGGREGATE(4,6,C2:C6)"), 610);
  assert.equal(calc("=AGGREGATE(14,6,C2:C6,2)"), 450);
  assert.equal(calc('=XMATCH("Печенье",A2:A6)'), 3);
  assert.equal(calc("=XMATCH(200,C2:C6,-1)"), 3); // найближче менше: 150
  assert.equal(calc("=XMATCH(200,C2:C6,1)"), 2); // найближче більше: 450
  assert.equal(calc('=XMATCH("П*",A2:A6,2)'), 3);
  assert.deepEqual(calc('=XMATCH("Нет",A2:A6)'), { error: "#N/A" });
});

test("ДВСИЛ (INDIRECT) читає клітинку за текстом адреси", () => {
  assert.equal(calc('=INDIRECT("C"&2)'), 120);
  assert.equal(calc('=INDIRECT("B3")'), "Напитки");
  assert.equal(calc('=INDIRECT("C"&COUNTA(A2:A6))'), 610);
  assert.equal(calc('=SUM(INDIRECT("C2:C4"))'), 720);
  assert.equal(calc("=OFFSET(A1,COUNTA(A2:A6),2)"), 90);
  assert.equal(calc("=SUM(OFFSET(C1,1,0,3,1))"), 720);
  assert.ok(rewriteFormula("=OFFSET(A1,1,2)").includes("XOFFSET(A1:A1"));
});

test("TEXTBEFORE, TEXTAFTER, TEXTSPLIT", () => {
  assert.equal(calc('=TEXTBEFORE("а-б-в","-")'), "а");
  assert.equal(calc('=TEXTBEFORE("а-б-в","-",2)'), "а-б");
  assert.equal(calc('=TEXTAFTER("а-б-в","-")'), "б-в");
  assert.equal(calc('=TEXTAFTER("а-б-в","-",-1)'), "в");
  assert.deepEqual(calc('=TEXTAFTER("abc","-")'), { error: "#N/A" });
  assert.equal(calc('=TEXTAFTER("abc","-",1,0,0,"нет")'), "нет");
  assert.deepEqual(row('=TEXTSPLIT("Иван Петров Сидоров"," ")', "H1", 3), ["Иван", "Петров", "Сидоров"]);
});

test("динамічні масиви: SORT, SORTBY, UNIQUE, FILTER, SEQUENCE, VSTACK, HSTACK, CHOOSECOLS", () => {
  assert.deepEqual(column("=SORT(C2:C6)", "H1", 3), [90, 120, 150]);
  assert.deepEqual(column("=SORTBY(A2:A6,C2:C6,-1)", "H1", 3), ["Мёд", "Кофе", "Печенье"]);
  assert.deepEqual(column("=UNIQUE(B2:B6)", "H1", 3), ["Напитки", "Еда", null]);
  assert.deepEqual(column("=FILTER(A2:A6,C2:C6>400)", "H1", 3), ["Кофе", "Мёд", null]);
  assert.deepEqual(column("=SEQUENCE(4)", "H1", 4), [1, 2, 3, 4]);
  assert.deepEqual(column("=VSTACK(A2:A3,A5)", "H1", 3), ["Чай", "Кофе", "Мёд"]);
  assert.deepEqual(row("=HSTACK(A2,C2,D2)", "H1", 3), ["Чай", 120, 3]);
  assert.deepEqual(column("=CHOOSECOLS(A2:D3,1,3)", "H1", 2), ["Чай", "Кофе"]);
  assert.deepEqual(row("=CHOOSECOLS(A2:D3,1,3)", "H1", 2), ["Чай", 120]);
});

test("LET и LAMBDA", () => {
  assert.equal(calc("=LET(x,10,y,5,x*y)"), 50);
  assert.equal(calc("=LET(price,C2,qty,D2,total,price*qty,total*2)"), 720);
  assert.equal(calc("=LAMBDA(a,b,a+b)(2,3)"), 5);
  assert.equal(calc("=LET(sq,LAMBDA(n,n*n),sq(4)+sq(3))"), 25);
  assert.equal(calc('=LET(s,"x,y",LEN(s))'), 3);
});

test("статистика: MODE, RANK, FORECAST, TREND", () => {
  assert.equal(calc("=MODE(1,2,2,3)"), 2);
  assert.equal(calc("=RANK(450,C2:C6)"), 2);
  assert.equal(calc("=RANK(450,C2:C6,1)"), 4);
  const s = new Sheet([[1, 10], [2, 20], [3, 30]], { rows: 6, cols: 6 });
  s.set(parseA1("D1")!, "=FORECAST(4,B1:B3,A1:A3)");
  assert.equal(Math.round(s.value(parseA1("D1")!) as number), 40);
  s.set(parseA1("E1")!, "=TREND(B1:B3,A1:A3,A1:A3)");
  assert.equal(Math.round(s.value(parseA1("E3")!) as number), 30);
  s.destroy();
});

test("GROUPBY и PIVOTBY", () => {
  const g = column("=GROUPBY(B1:B6,C1:C6,SUM)", "H1", 4);
  assert.deepEqual(g, ["Категория", "Еда", "Напитки", "Total"]);
  const s = new Sheet(DATA, { rows: 20, cols: 12 });
  s.set(parseA1("H1")!, "=GROUPBY(B2:B6,D2:D6,SUM,0)");
    assert.equal(s.value(parseA1("I1")!), 11); // Їжа
  assert.equal(s.value(parseA1("I2")!), 4); // Напої
  s.destroy();
});

test("російські назви нових функцій перекладаються", () => {
  assert.equal(toCanonical('=СРЗНАЧЕСЛИМН(C2:C6;B2:B6;"Еда")', "ru"), '=AVERAGEIFS(C2:C6,B2:B6,"Еда")');
  assert.equal(toCanonical("=ПОИСКПОЗX(1;A1:A3)", "ru"), "=XMATCH(1,A1:A3)");
  assert.equal(toCanonical('=ТЕКСТДО("а-б";"-")', "ru"), '=TEXTBEFORE("а-б","-")');
  assert.equal(toCanonical("=СОРТПО(A1:A3;B1:B3)", "ru"), "=SORTBY(A1:A3,B1:B3)");
  assert.equal(toCanonical("=ФИЛЬТР(A1:A3;B1:B3>0)", "ru"), "=FILTER(A1:A3,B1:B3>0)");
  assert.equal(toCanonical("=УНИК(A1:A3)", "ru"), "=UNIQUE(A1:A3)");
  assert.equal(toCanonical("=СОРТ(A1:A3)", "ru"), "=SORT(A1:A3)");
  assert.equal(toCanonical("=ПОСЛЕД(3)", "ru"), "=SEQUENCE(3)");
});

test("ЦІЛЕ (INT) округлює вниз, як в Excel", () => {
  assert.equal(calc("=INT(-5.5)"), -6);
  assert.equal(calc("=INT(5.9)"), 5);
  assert.equal(toCanonical("=ЦЕЛОЕ(A1)", "ru"), "=INT(A1)");
});

test("Google Sheets: багатоумовний FILTER, SORT з FALSE, SPLIT і AVERAGEIFS з пропусками", () => {
  assert.deepEqual(column('=FILTER(A2:A6,B2:B6="Еда",C2:C6>100)', "H1", 3), ["Печенье", "Мёд", null]);
  assert.equal(calc('=FILTER(A2:A6,C2:C6>9999,"нет")'), "нет");
  assert.deepEqual(column("=SORT(C2:C6,1,FALSE)", "H1", 3), [610, 450, 150]);
  assert.deepEqual(column("=SORT(A2:C6,3,FALSE)", "H1", 2), ["Мёд", "Кофе"]);
  assert.deepEqual(row('=SPLIT("2025-01-01|paid_search|","|",FALSE,FALSE)', "H1", 3), ["2025-01-01", "paid_search", ""]);
  assert.deepEqual(row('=SPLIT("a,,b",",",TRUE,TRUE)', "H1", 2), ["a", "b"]);
  const s = new Sheet([["x", 10], ["x", null], ["x", "текст"], ["x", 20], ["y", 100]], { rows: 6, cols: 4 });
  s.set(parseA1("D1")!, '=AVERAGEIFS(B1:B5,A1:A5,"x")');
  assert.equal(s.value(parseA1("D1")!), 15);
  s.destroy();
});

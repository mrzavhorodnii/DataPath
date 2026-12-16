/**
 * Друкує значення формул у таблицях-симуляторах уроку та в еталонах Excel-завдань — щоб звіряти числа в тексті.
 *
 *   node --import tsx scripts/lib/xl-run.mts content/sheets/NN-slug.mdx
 *   node --import tsx scripts/lib/xl-run.mts --ex data/exercises/файл.json
 *   node --import tsx scripts/lib/xl-run.mts --f "=SUM(1,2)"        — одна формула
 *   XL_ALL=1 node …                                              — показувати й значення «переливання» динамічних масивів
 */
import fs from "node:fs";
import { Sheet, a1, expandRange, type CellValue } from "../../lib/excel/engine.ts";
import { extractExcelSimulators } from "./mdx-extract.ts";

const show = (v: CellValue) => (v === null ? "·" : typeof v === "object" ? v.error : typeof v === "string" ? JSON.stringify(v) : String(v));
const args = process.argv.slice(2);

function dump(data: (string | number | null)[][], rows = 8, cols = 6, label = "") {
  const sheet = new Sheet(data, { rows, cols });
  console.log(`\n=== ${label} ===`);
  for (let r = 0; r < sheet.rows; r++) {
    for (let c = 0; c < sheet.cols; c++) {
      const ref = { col: c, row: r };
      if (sheet.isFormula(ref)) console.log(`${a1(ref)}: ${sheet.raw(ref)} → ${show(sheet.value(ref))}`);
      else if (process.env.XL_ALL && sheet.value(ref) !== null && !data[r]?.[c]) console.log(`${a1(ref)}: (переливання) ${show(sheet.value(ref))}`);
    }
  }
  sheet.destroy();
}

if (args[0] === "--f") {
  const s = new Sheet([[]], { rows: 12, cols: 8 });
  s.set({ col: 0, row: 0 }, args[1]);
  console.log(args[1], "→", show(s.value({ col: 0, row: 0 })));
} else if (args[0] === "--ex") {
  const list = JSON.parse(fs.readFileSync(args[1], "utf8")) as { id: string; type: string; data: (string | number | null)[][]; solution: Record<string, string>; answerRange: string }[];
  for (const ex of list) {
    if (ex.type !== "excel") continue;
    const sheet = new Sheet(ex.data);
    for (const [cell, f] of Object.entries(ex.solution)) sheet.set(expandRange(cell)[0], f);
    console.log(`${ex.id}: ` + expandRange(ex.answerRange).map((c) => `${a1(c)}=${show(sheet.value(c))}`).join("  "));
    sheet.destroy();
  }
} else {
  const src = fs.readFileSync(args[0], "utf8");
  for (const snip of extractExcelSimulators(src)) dump(snip.data, snip.rows ?? 8, snip.cols ?? 6, `рядок ${snip.line}`);
}

"use client";

import { HyperFormula, type ConfigParams, type RawCellContent, type SimpleCellAddress } from "hyperformula";
import { registerExtras } from "./extras";
import { fromEngineFormula, toEngineFormula } from "./formula";

/* ---------- Адреси A1 ---------- */

export function columnName(index: number): string {
  let n = index + 1;
  let name = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    name = String.fromCharCode(65 + rem) + name;
    n = Math.floor((n - 1) / 26);
  }
  return name;
}

export function columnIndex(name: string): number {
  return name.split("").reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
}

export interface CellRef {
  col: number;
  row: number;
}

export const a1 = ({ col, row }: CellRef) => `${columnName(col)}${row + 1}`;

export function parseA1(ref: string): CellRef | null {
  const m = ref.trim().toUpperCase().match(/^\$?([A-Z]+)\$?(\d+)$/);
  return m ? { col: columnIndex(m[1]), row: Number(m[2]) - 1 } : null;
}

/** Розгортає діапазон `E2:E6`, список діапазонів `D2:D5,E2:E4` або одиничну клітинку у список клітинок. */
export function expandRange(range: string): CellRef[] {
  const cells: CellRef[] = [];
  const seen = new Set<string>();
  for (const part of range.split(",")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const [from, to] = trimmed.split(":");
    const a = parseA1(from);
    const b = parseA1(to ?? from);
    if (!a || !b) continue;
    for (let row = Math.min(a.row, b.row); row <= Math.max(a.row, b.row); row++) {
      for (let col = Math.min(a.col, b.col); col <= Math.max(a.col, b.col); col++) {
        const key = `${col},${row}`;
        if (!seen.has(key)) {
          seen.add(key);
          cells.push({ col, row });
        }
      }
    }
  }
  return cells;
}

/* ---------- Аркуш ---------- */

export type CellValue = number | string | boolean | null | { error: string };

export interface SheetOptions {
  rows: number;
  cols: number;
}

/** Тонка обгортка над HyperFormula: один аркуш, англійський запис формул. */
export class Sheet {
  private hf: HyperFormula;
  readonly rows: number;
  readonly cols: number;
  /** Формули, які рушій отримав у «розгорнутому» вигляді (LET, OFFSET…): користувачу показуємо те, що він ввів. */
  private originals = new Map<string, string>();

  constructor(data: RawCellContent[][], options: Partial<SheetOptions> = {}) {
    registerExtras();
    const config: Partial<ConfigParams> = { licenseKey: "gpl-v3", language: "enGB", useArrayArithmetic: true };
    const prepared = data.map((row, r) =>
      row.map((cell, c) => {
        if (typeof cell !== "string") return cell;
        const engine = toEngineFormula(cell);
        if (cell.startsWith("=") && engine !== toEngineFormula.plain(cell)) this.originals.set(`${c},${r}`, cell);
        return engine;
      }),
    );
    this.hf = HyperFormula.buildFromArray(prepared, config);
    const size = this.hf.getSheetDimensions(0);
    const dataRows = data.length;
    const dataCols = data.reduce((m, row) => Math.max(m, row.length), 0);
    this.rows = Math.max(options.rows ?? 0, size.height, dataRows);
    this.cols = Math.max(options.cols ?? 0, size.width, dataCols);
  }

  private addr(ref: CellRef): SimpleCellAddress {
    return { sheet: 0, col: ref.col, row: ref.row };
  }

  /** Початковий вміст клітинки: число, текст або формула з «=». */
  raw(ref: CellRef): string {
    const original = this.originals.get(`${ref.col},${ref.row}`);
    if (original !== undefined) return original;
    const a = this.addr(ref);
    const formula = this.hf.getCellFormula(a);
    if (formula) return fromEngineFormula(formula);
    const v = this.hf.getCellSerialized(a);
    return v === null || v === undefined ? "" : String(v);
  }

  isFormula(ref: CellRef): boolean {
    return this.hf.doesCellHaveFormula(this.addr(ref));
  }

  value(ref: CellRef): CellValue {
    const v = this.hf.getCellValue(this.addr(ref));
    if (v === null || v === undefined) return null;
    if (typeof v === "object") return { error: (v as { value: string }).value };
    return v as CellValue;
  }

  set(ref: CellRef, content: string) {
    const key = `${ref.col},${ref.row}`;
    const engine = content === "" ? null : toEngineFormula(content);
    if (content.startsWith("=") && engine !== toEngineFormula.plain(content)) this.originals.set(key, content);
    else this.originals.delete(key);
    this.hf.setCellContents(this.addr(ref), engine);
  }

  /** Клітинки, від яких залежить формула (на що вона посилається). */
  precedents(ref: CellRef): CellRef[] {
    return this.collect(() => this.hf.getCellPrecedents(this.addr(ref)));
  }

  /**
   * Клітинки, які використовують значення цієї клітинки.
   * HyperFormula для залежності через діапазон (SUM(A1:A3)) віддає сам діапазон, а не формулу, тому рахуємо самі:
   * це всі формули аркуша, у попередниках яких є ця клітинка.
   */
  dependents(ref: CellRef): CellRef[] {
    const out: CellRef[] = [];
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const cell = { col, row };
        if (!this.isFormula(cell)) continue;
        if (this.precedents(cell).some((p) => p.col === ref.col && p.row === ref.row)) out.push(cell);
      }
    }
    return out;
  }

  private collect(fn: () => unknown[]): CellRef[] {
    try {
      const out: CellRef[] = [];
      for (const item of fn() as Array<{ start?: SimpleCellAddress; end?: SimpleCellAddress; col?: number; row?: number }>) {
        if (item.start && item.end) {
          for (let row = item.start.row; row <= item.end.row; row++) for (let col = item.start.col; col <= item.end.col; col++) out.push({ col, row });
        } else if (item.col !== undefined && item.row !== undefined) {
          out.push({ col: item.col, row: item.row });
        }
      }
      return out;
    } catch {
      return [];
    }
  }

  destroy() {
    this.hf.destroy();
  }
}

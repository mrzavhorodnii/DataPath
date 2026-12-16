/** Копіювання формул: як змінюються посилання A1, $A1, A$1, $A$1 при зсуві формули на рядки й стовпці. */
import { columnIndex, columnName } from "./engine";

export type RefMode = "relative" | "absolute" | "mixed-col" | "mixed-row";

export interface ParsedRef {
  colAbs: boolean;
  col: number;
  rowAbs: boolean;
  row: number;
}

export function parseRef(ref: string): ParsedRef | null {
  const m = ref.match(/^(\$?)([A-Za-z]{1,3})(\$?)(\d+)$/);
  return m ? { colAbs: m[1] === "$", col: columnIndex(m[2].toUpperCase()), rowAbs: m[3] === "$", row: Number(m[4]) - 1 } : null;
}

export function formatRef(p: ParsedRef): string {
  return `${p.colAbs ? "$" : ""}${columnName(p.col)}${p.rowAbs ? "$" : ""}${p.row + 1}`;
}

/** Зсуває одне посилання: абсолютні частини ($) лишаються на місці, відносні рухаються. Вихід за край аркуша — null (#ПОСИЛ!). */
export function shiftRef(ref: string, dRow: number, dCol: number): string | null {
  const p = parseRef(ref);
  if (!p) return ref;
  const col = p.colAbs ? p.col : p.col + dCol;
  const row = p.rowAbs ? p.row : p.row + dRow;
  if (col < 0 || row < 0) return null;
  return formatRef({ ...p, col, row });
}

export function modeOf(ref: string): RefMode {
  const p = parseRef(ref);
  if (!p) return "relative";
  return p.colAbs && p.rowAbs ? "absolute" : p.colAbs ? "mixed-col" : p.rowAbs ? "mixed-row" : "relative";
}

/** Приводить посилання до потрібного типу (F4 перемикає по колу: A1 → $A$1 → A$1 → $A1 → A1). */
export function withMode(ref: string, mode: RefMode): string {
  const p = parseRef(ref);
  if (!p) return ref;
  return formatRef({ ...p, colAbs: mode === "absolute" || mode === "mixed-col", rowAbs: mode === "absolute" || mode === "mixed-row" });
}

export const F4_CYCLE: RefMode[] = ["relative", "absolute", "mixed-row", "mixed-col"];
export const nextF4 = (ref: string): string => withMode(ref, F4_CYCLE[(F4_CYCLE.indexOf(modeOf(ref)) + 1) % F4_CYCLE.length]);

/** Зсуває всі посилання у формулі (рядки в лапках і назви функцій не чіпаємо). Помилка виходу за аркуш — «#REF!». */
export function shiftFormula(formula: string, dRow: number, dCol: number): string {
  if (!formula.startsWith("=")) return formula;
  const parts = formula.split(/("(?:[^"]|"")*")/);
  return parts
    .map((part, i) => {
      if (i % 2) return part;
      return part.replace(/(\$?[A-Za-z]{1,3}\$?\d+)(?![A-Za-z0-9_(])/g, (m, ref, offset: number) => {
        // не частина довшого ідентифікатора
        const before = part[offset - 1];
        if (before && /[A-Za-z0-9_.]/.test(before)) return m;
        const shifted = shiftRef(ref, dRow, dCol);
        return shifted ?? "#REF!";
      });
    })
    .join("");
}

/**
 * Змістовні перевірки SQL, які не ловить просте виконання запиту.
 *
 * Головна — «фільтр за періодом до вікна»: `WHERE month >= '2025-01-01'` у тому самому SELECT, що й
 * `sum(...) OVER (ORDER BY month)`, виконується раніше за вікно. Наростаючий підсумок починається з нуля,
 * у LAG зникає попередній період, ковзне середнє отримує неповну рамку. Зазвичай це помилка:
 * вікно рахують у підзапиті або CTE, а період відбирають ззовні. Якщо фільтр до вікна задуманий (наприклад,
 * база індексу — перший місяць відібраного періоду), у коді ставлять коментар зі словом «навмисно».
 */
import { splitStatements } from "../../lib/sql/split";

export interface WindowFilterIssue {
  column: string;
  where: string;
}

/** Прибирає коментарі та замінює вміст рядків на пробіли тієї самої довжини, зберігаючи позиції. */
function mask(sql: string): string {
  let out = "";
  let i = 0;
  while (i < sql.length) {
    const ch = sql[i];
    if (ch === "-" && sql[i + 1] === "-") {
      const end = sql.indexOf("\n", i);
      const stop = end === -1 ? sql.length : end;
      out += " ".repeat(stop - i);
      i = stop;
    } else if (ch === "/" && sql[i + 1] === "*") {
      const end = sql.indexOf("*/", i + 2);
      const stop = end === -1 ? sql.length : end + 2;
      out += " ".repeat(stop - i);
      i = stop;
    } else if (ch === "'") {
      let j = i + 1;
      while (j < sql.length && !(sql[j] === "'" && sql[j + 1] !== "'")) j += sql[j] === "'" ? 2 : 1;
      out += "'" + "x".repeat(Math.max(0, j - i - 1)) + "'";
      i = j + 1;
    } else {
      out += ch;
      i++;
    }
  }
  return out;
}

/** Позиція закривальної дужки для відкривальної в `open`. */
function closing(text: string, open: number): number {
  let depth = 0;
  for (let j = open; j < text.length; j++) {
    if (text[j] === "(") depth++;
    else if (text[j] === ")" && --depth === 0) return j;
  }
  return text.length;
}

/**
 * Текст одного рівня SELECT. Вкладені підзапити та умови `FILTER (WHERE …)` замінено на «( )»,
 * а дужки виразів розкрито: вікно може стояти всередині `round(sum(x) OVER (…))`.
 */
function flattenLevel(text: string, start: number, stop = text.length): string {
  let out = "";
  let i = start;
  while (i < stop) {
    const ch = text[i];
    if (ch === ")") break;
    if (ch === "(") {
      const j = closing(text, i);
      const inner = text.slice(i + 1, j);
      const before = out.replace(/\s+$/, "");
      if (/^\s*(SELECT|WITH|VALUES)\b/i.test(inner) || /\bFILTER$/i.test(before)) out += "( )";
      else out += "(" + flattenLevel(text, i + 1, j) + ")";
      i = j + 1;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

/** Усі рівні SELECT у тексті (кожне ключове слово SELECT починає свій рівень). */
function selectLevels(sql: string): string[] {
  const text = mask(sql);
  const levels: string[] = [];
  for (const m of text.matchAll(/\bSELECT\b/gi)) levels.push(flattenLevel(text, m.index!));
  return levels;
}

const bareColumn = (expr: string) => {
  const m = expr.trim().match(/^(?:[a-z_][a-z0-9_]*\.)?([a-z_][a-z0-9_]*)/i);
  return m ? m[1].toLowerCase() : null;
};

/** Шукає фільтр за нижньою межею того самого стовпця, за яким упорядковано вікно, на тому самому рівні SELECT. */
export function findWindowFilterIssues(sql: string): WindowFilterIssue[] {
  if (/навмисно/i.test(sql)) return [];
  const issues: WindowFilterIssue[] = [];
  for (const statement of splitStatements(sql)) {
    for (const level of selectLevels(statement)) {
      const windows: string[] = [];
      for (const m of level.matchAll(/\bOVER\s*\(([^()]*(?:\([^()]*\)[^()]*)*)\)/gi)) windows.push(m[1]);
      for (const m of level.matchAll(/\bWINDOW\s+\w+\s+AS\s*\(([^()]*(?:\([^()]*\)[^()]*)*)\)/gi)) windows.push(m[1]);
      if (!windows.length) continue;
      const where = level.match(/\bWHERE\b([\s\S]*?)(?=\bGROUP\s+BY\b|\bHAVING\b|\bWINDOW\b|\bORDER\s+BY\b|\bLIMIT\b|\bOFFSET\b|$)/i)?.[1];
      if (!where) continue;
      for (const w of windows) {
        const order = w.match(/\bORDER\s+BY\s+([^,]+?)(?:\s+(?:ASC|DESC))?(?:,|\bROWS\b|\bRANGE\b|\bGROUPS\b|$)/i)?.[1];
        const col = order ? bareColumn(order) : null;
        if (!col) continue;
        // Розбиття за роком робить «з початку року» коректним і за фільтра до вікна.
        const partition = w.match(/\bPARTITION\s+BY\s+([\s\S]*?)(?:\bORDER\b|$)/i)?.[1] ?? "";
        if (/year/i.test(partition)) continue;
        const re = new RegExp(`(?:[a-z_][a-z0-9_]*\\.)?\\b${col}\\b(?:::\\w+)?\\s*(>=|>|BETWEEN)`, "i");
        if (re.test(where)) issues.push({ column: col, where: where.trim().replace(/\s+/g, " ") });
      }
    }
  }
  return issues;
}

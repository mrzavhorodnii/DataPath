/** Розбір формули на частини та покрокове обчислення — як «Обчислити формулу» в Excel. */
import { Sheet, type CellValue } from "./engine";

export interface ExplainStep {
  /** Фрагмент формули без «=». */
  text: string;
  kind: "function" | "expression";
  /** Назва функції (для kind = function). */
  name?: string;
  /** Глибина вкладеності: 0 — уся формула. */
  depth: number;
  value: CellValue;
}

interface Node {
  text: string;
  kind: "function" | "expression";
  name?: string;
  children: Node[];
}

const IDENT_START = /[A-Za-z]/;
const IDENT_PART = /[A-Za-z0-9_.]/;

/** Ділить текст аргументів функції за комами верхнього рівня. */
function splitArgs(inner: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let last = 0;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (ch === '"') {
      i++;
      while (i < inner.length && !(inner[i] === '"' && inner[i + 1] !== '"')) i += inner[i] === '"' ? 2 : 1;
    } else if (ch === "(" || ch === "{") depth++;
    else if (ch === ")" || ch === "}") depth--;
    else if (ch === "," && depth === 0) {
      out.push(inner.slice(last, i));
      last = i + 1;
    }
  }
  out.push(inner.slice(last));
  return out.map((a) => a.trim()).filter((a, i, arr) => a !== "" || arr.length > 1);
}

/** Будує дерево: вираз → виклики функцій верхнього рівня → їхні аргументи. */
function parse(text: string): Node {
  const children: Node[] = [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '"') {
      i++;
      while (i < text.length && !(text[i] === '"' && text[i + 1] !== '"')) i += text[i] === '"' ? 2 : 1;
      i++;
      continue;
    }
    if (IDENT_START.test(ch) && (i === 0 || !IDENT_PART.test(text[i - 1]) && text[i - 1] !== "$")) {
      let j = i + 1;
      while (j < text.length && IDENT_PART.test(text[j])) j++;
      let k = j;
      while (text[k] === " ") k++;
      if (text[k] === "(") {
        let depth = 0;
        let end = k;
        for (; end < text.length; end++) {
          if (text[end] === '"') {
            end++;
            while (end < text.length && !(text[end] === '"' && text[end + 1] !== '"')) end += text[end] === '"' ? 2 : 1;
          } else if (text[end] === "(") depth++;
          else if (text[end] === ")" && --depth === 0) break;
        }
        const inner = text.slice(k + 1, end);
        const node: Node = { text: text.slice(i, end + 1), kind: "function", name: text.slice(i, j).toUpperCase(), children: [] };
        for (const arg of splitArgs(inner)) {
          const child = parse(arg);
          // аргумент, що складається з одного виклику, не дублюємо
          node.children.push(child.children.length === 1 && child.children[0].text === child.text ? child.children[0] : child);
        }
        children.push(node);
        i = end + 1;
        continue;
      }
      i = j;
      continue;
    }
    i++;
  }
  return { text, kind: "expression", children };
}

const hasOperator = (t: string) => {
  let depth = 0;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (ch === '"') {
      i++;
      while (i < t.length && !(t[i] === '"' && t[i + 1] !== '"')) i += t[i] === '"' ? 2 : 1;
    } else if (ch === "(") depth++;
    else if (ch === ")") depth--;
    else if (depth === 0 && /[+*/^&<>=-]/.test(ch) && i > 0) return true;
  }
  return false;
};

/** Кроки обчислення: спочатку найвнутрішні частини, наприкінці — уся формула. */
export function explainFormula(formula: string, data: (string | number | null)[][], size = { rows: 20, cols: 12 }): ExplainStep[] {
  const body = formula.replace(/^=/, "");
  const root = parse(body);
  const sheet = new Sheet(data, size);
  const scratch = { col: size.cols + 3, row: 0 };
  const evaluate = (text: string): CellValue => {
    sheet.set(scratch, `=${text}`);
    return sheet.value(scratch);
  };
  const steps: ExplainStep[] = [];
  const seen = new Set<string>();
  const walk = (node: Node, depth: number) => {
    for (const child of node.children) {
      walk(child, depth + 1);
    }
    const trivial = node.kind === "expression" && !hasOperator(node.text);
    if (trivial) return;
    const id = `${node.kind}:${node.text}`;
    if (seen.has(id)) return;
    seen.add(id);
    steps.push({ text: node.text, kind: node.kind, name: node.name, depth, value: evaluate(node.text) });
  };
  // Корінь: якщо вся формула — виклик функції, він єдиний нащадок кореня.
  const top = root.children.length === 1 && root.children[0].text === root.text ? root.children[0] : root;
  walk(top, 0);
  if (!steps.length || steps[steps.length - 1].text !== body) steps.push({ text: body, kind: "expression", depth: 0, value: evaluate(body) });
  sheet.destroy();
  return steps;
}

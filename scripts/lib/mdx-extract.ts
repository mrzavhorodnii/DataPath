/**
 * Витягує з MDX-уроків те, що можна перевірити автоматично:
 * код пісочниць, дані квізів і картки. Контент свій, тому JS-вирази обчислюються через Function.
 */

export interface SandboxSnippet {
  kind: "SqlSandbox" | "ExplainVisualizer" | "PythonSandbox";
  code: string;
  dataset: string;
  writable: boolean;
  datasets: string[];
  /** Приклад навмисно містить помилку (урок показує, як вона виглядає). */
  expectError: boolean;
  line: number;
  /** Для `<MetricsSandbox>`: SQL- і Python-частина однієї пари; результати мають збігатися. */
  pair?: boolean;
}

/** Знаходить кінець виразу у фігурних дужках: `{ … }` з урахуванням рядків і шаблонних літералів. */
export function matchBraces(src: string, open: number): number {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    const ch = src[i];
    if (ch === "`") {
      i++;
      while (i < src.length && src[i] !== "`") i += src[i] === "\\" ? 2 : 1;
    } else if (ch === '"' || ch === "'") {
      const q = ch;
      i++;
      while (i < src.length && src[i] !== q) i += src[i] === "\\" ? 2 : 1;
    } else if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

const lineOf = (src: string, index: number) => src.slice(0, index).split("\n").length;

/** Значення JS-виразу з атрибута `name={…}`. */
export function readExpression(attrs: string, name: string): unknown {
  const m = new RegExp(`\\b${name}=\\{`).exec(attrs);
  if (!m) return undefined;
  const open = m.index + m[0].length - 1;
  const close = matchBraces(attrs, open);
  if (close < 0) throw new Error(`не закрита дужка в атрибуті ${name}`);
  return new Function(`return (${attrs.slice(open + 1, close)});`)();
}

/** Розбирає теги виду `<Name … />` (з вкладеними {} в атрибутах). */
export function findTags(src: string, name: string): { attrs: string; line: number }[] {
  const tags: { attrs: string; line: number }[] = [];
  const re = new RegExp(`<${name}(?=[\\s/>])`, "g");
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    let i = m.index + m[0].length;
    let end = -1;
    while (i < src.length) {
      const ch = src[i];
      if (ch === "{") {
        const close = matchBraces(src, i);
        if (close < 0) break;
        i = close + 1;
        continue;
      }
      if (ch === '"' || ch === "'") {
        const q = ch;
        i++;
        while (i < src.length && src[i] !== q) i++;
      } else if (ch === ">") {
        end = i;
        break;
      }
      i++;
    }
    if (end < 0) throw new Error(`рядок ${lineOf(src, m.index)}: тег <${name}> не закрито`);
    tags.push({ attrs: src.slice(m.index + m[0].length, end), line: lineOf(src, m.index) });
  }
  return tags;
}

/** Прибирає з рядка атрибутів усі вирази в {…}, залишаючи лише прості атрибути. */
function stripExpressions(attrs: string): string {
  let out = "";
  for (let i = 0; i < attrs.length; i++) {
    if (attrs[i] === "{") {
      const close = matchBraces(attrs, i);
      if (close < 0) break;
      i = close;
    } else out += attrs[i];
  }
  return out;
}

export function extractSandboxes(src: string): SandboxSnippet[] {
  const out: SandboxSnippet[] = [];
  for (const kind of ["SqlSandbox", "ExplainVisualizer", "PythonSandbox"] as const) {
    for (const { attrs, line } of findTags(src, kind)) {
      const code = readExpression(attrs, "code");
      if (typeof code !== "string") continue;
      const bare = stripExpressions(attrs);
      out.push({
        kind,
        code,
        dataset: /dataset="(\w+)"/.exec(bare)?.[1] ?? "shopflow",
        writable: /\bwritable\b/.test(bare),
        expectError: /\bexpectError\b/.test(bare),
        datasets: (readExpression(attrs, "datasets") as string[] | undefined) ?? [],
        line,
      });
    }
  }
  // <MetricsSandbox sql={…} python={…} datasets={…} /> дає пару: SQL-фрагмент і Python-фрагмент з одним номером рядка.
  for (const { attrs, line } of findTags(src, "MetricsSandbox")) {
    const sql = readExpression(attrs, "sql");
    const python = readExpression(attrs, "python");
    if (typeof sql !== "string" || typeof python !== "string") continue;
    const datasets = (readExpression(attrs, "datasets") as string[] | undefined) ?? [];
    const compare = readExpression(attrs, "compare");
    const bare = stripExpressions(attrs);
    const dataset = /dataset="(\w+)"/.exec(bare)?.[1] ?? "shopflow";
    const pair = compare !== false;
    out.push({ kind: "SqlSandbox", code: sql, dataset, writable: false, expectError: false, datasets: [], line, pair });
    out.push({ kind: "PythonSandbox", code: python, dataset, writable: false, expectError: false, datasets, line, pair });
  }
  return out;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  answer: number | number[];
  explanation: string;
}

export function extractQuizzes(src: string): { id: string; questions: QuizQuestion[]; line: number }[] {
  return findTags(src, "Quiz").map(({ attrs, line }) => ({
    id: /\bid="([^"]+)"/.exec(attrs)?.[1] ?? "",
    questions: readExpression(attrs, "questions") as QuizQuestion[],
    line,
  }));
}

export function extractFlashcards(src: string): { id: string; cards: { front: string; back: string }[]; line: number }[] {
  return findTags(src, "Flashcards").map(({ attrs, line }) => ({
    id: /\bid="([^"]+)"/.exec(attrs)?.[1] ?? "",
    cards: readExpression(attrs, "cards") as { front: string; back: string }[],
    line,
  }));
}

export interface ExcelSnippet {
  data: (string | number | null)[][];
  rows?: number;
  cols?: number;
  /** Приклад навмисно показує помилки Excel (урок про #Н/Д, #ЗНАЧ! тощо). */
  expectError: boolean;
  line: number;
}

/** Таблиці-симулятори `<ExcelSimulator data={[[…]]} />` з уроку. */
export function extractExcelSimulators(src: string): ExcelSnippet[] {
  const out: ExcelSnippet[] = [];
  for (const { attrs, line } of findTags(src, "ExcelSimulator")) {
    const data = readExpression(attrs, "data");
    if (!Array.isArray(data)) continue;
    const bare = stripExpressions(attrs);
    out.push({
      data: data as ExcelSnippet["data"],
      rows: readExpression(attrs, "rows") as number | undefined,
      cols: readExpression(attrs, "cols") as number | undefined,
      expectError: /\bexpectError\b/.test(bare),
      line,
    });
  }
  return out;
}

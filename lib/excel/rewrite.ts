/**
 * Текстові підстановки у формулах (на англійському записі) для функцій, яких немає в HyperFormula:
 * LET і LAMBDA (прямий виклик), AVERAGEIFS, OFFSET, назви функцій у GROUPBY/PIVOTBY.
 * Результат — звичайна формула, зрозуміла рушію; користувач і далі бачить початковий запис.
 */

interface Call {
  start: number;
  /** Індекс відкривної дужки. */
  open: number;
  /** Індекс закривної дужки. */
  close: number;
  args: string[];
}

const IDENT_PART = /[A-Za-zА-Яа-яЁё0-9_.$]/;

/** Знаходить парну дужку й ділить аргументи за комами верхнього рівня. Рядки та вкладені дужки враховуються. */
function parseArgs(src: string, open: number): { close: number; args: string[] } | null {
  let depth = 0;
  let last = open + 1;
  const args: string[] = [];
  for (let i = open; i < src.length; i++) {
    const ch = src[i];
    if (ch === '"') {
      i++;
      while (i < src.length && !(src[i] === '"' && src[i + 1] !== '"')) i += src[i] === '"' ? 2 : 1;
    } else if (ch === "(" || ch === "{") depth++;
    else if (ch === ")" || ch === "}") {
      depth--;
      if (depth === 0) {
        args.push(src.slice(last, i));
        return { close: i, args };
      }
    } else if (ch === "," && depth === 1) {
      args.push(src.slice(last, i));
      last = i + 1;
    }
  }
  return null;
}

/** Перший виклик функції name( … ) поза рядковими літералами. */
function findCall(src: string, name: string, from = 0): Call | null {
  const re = new RegExp(`${name}\\s*\\(`, "gi");
  re.lastIndex = from;
  let inStr = false;
  // Позиції поза рядками: проходимо текст, позначаючи лапки.
  const outside = new Array<boolean>(src.length).fill(true);
  for (let i = 0; i < src.length; i++) {
    if (src[i] === '"') {
      if (inStr && src[i + 1] === '"') {
        outside[i] = outside[i + 1] = false;
        i++;
        continue;
      }
      inStr = !inStr;
      outside[i] = false;
    } else outside[i] = !inStr;
  }
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    if (!outside[m.index]) continue;
    if (m.index > 0 && IDENT_PART.test(src[m.index - 1])) continue;
    const open = m.index + m[0].length - 1;
    const parsed = parseArgs(src, open);
    if (!parsed) return null;
    return { start: m.index, open, close: parsed.close, args: parsed.args };
  }
  return null;
}

/** Замінює ідентифікатор name (цілком, поза рядками) на replacement. Виклик name( … ) замінюється, лише якщо це LAMBDA. */
function substitute(text: string, name: string, replacement: string): string {
  const isLambda = /^\s*LAMBDA\s*\(/i.test(replacement);
  let out = "";
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '"') {
      let j = i + 1;
      while (j < text.length && !(text[j] === '"' && text[j + 1] !== '"')) j += text[j] === '"' ? 2 : 1;
      out += text.slice(i, j + 1);
      i = j + 1;
      continue;
    }
    if (/[A-Za-zА-Яа-яЁё_]/.test(ch) && (i === 0 || !IDENT_PART.test(text[i - 1]))) {
      let j = i + 1;
      while (j < text.length && IDENT_PART.test(text[j])) j++;
      const word = text.slice(i, j);
      const next = text.slice(j).match(/^\s*(.)/)?.[1];
      if (word.toLowerCase() === name.toLowerCase() && (next !== "(" || isLambda)) {
        out += isLambda ? replacement.trim() : `(${replacement})`;
      } else out += word;
      i = j;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

function replaceCall(src: string, call: Call, replacement: string, end = call.close + 1): string {
  return src.slice(0, call.start) + replacement + src.slice(end);
}

function expandLet(src: string): string {
  const call = findCall(src, "LET");
  if (!call) return src;
  const args = call.args.map((a) => a.trim());
  if (args.length < 3 || args.length % 2 === 0) return src;
  const names = args.filter((_, i) => i % 2 === 0 && i < args.length - 1);
  const values = args.filter((_, i) => i % 2 === 1);
  let body = args[args.length - 1];
  values.forEach((v, i) => {
    for (let j = i + 1; j < values.length; j++) values[j] = substitute(values[j], names[i], v);
    body = substitute(body, names[i], v);
  });
  return replaceCall(src, call, `(${body})`);
}

function expandLambdaCall(src: string): string {
  let from = 0;
  for (;;) {
    const call = findCall(src, "LAMBDA", from);
    if (!call) return src;
    let k = call.close + 1;
    while (src[k] === " ") k++;
    if (src[k] !== "(") {
      from = call.close + 1;
      continue;
    }
    const inv = parseArgs(src, k);
    if (!inv) return src;
    const params = call.args.slice(0, -1).map((a) => a.trim());
    let body = call.args[call.args.length - 1];
    params.forEach((p, i) => {
      body = substitute(body, p, (inv.args[i] ?? "").trim());
    });
    return replaceCall(src, call, `(${body})`, inv.close + 1);
  }
}

function expandAverageIfs(src: string): string {
  const call = findCall(src, "AVERAGEIFS");
  if (!call || call.args.length < 3) return src;
  const [avg, ...rest] = call.args.map((a) => a.trim());
  // COUNTIFS з умовою "<=9E+307" за діапазоном усереднення рахує лише числа й ігнорує порожні клітинки та текст.
  return replaceCall(src, call, `(SUMIFS(${avg},${rest.join(",")})/COUNTIFS(${avg},"<=9E+307",${rest.join(",")}))`);
}

/** OFFSET(A1; …) → XOFFSET(A1:A1; …): функція отримує посилання як діапазон і читає клітинки зі зміщенням (у HyperFormula зміщення OFFSET можуть бути лише числами). */
function expandOffset(src: string): string {
  const call = findCall(src, "OFFSET");
  if (!call) return src;
  const args = call.args.map((a) => a.trim());
  if (args.length < 3) return src;
  const ref = /^\$?[A-Za-z]{1,3}\$?\d+$/.test(args[0]) ? `${args[0]}:${args[0]}` : args[0];
  return replaceCall(src, call, `XOFFSET(${[ref, ...args.slice(1)].join(",")})`);
}

/** GROUPBY(…; …; SUM) → GROUPBY(…; …; "SUM"): в Excel функція передається за назвою. */
function quoteAggregatorNames(src: string): string {
  let out = src;
  for (const [fn, index] of [["GROUPBY", 2], ["PIVOTBY", 3]] as const) {
    let from = 0;
    for (;;) {
      const call = findCall(out, fn, from);
      if (!call) break;
      const arg = call.args[index]?.trim();
      if (arg && /^[A-Za-zА-Яа-яЁё.]+$/.test(arg) && !/^(TRUE|FALSE)$/i.test(arg)) {
        const parts = [...call.args];
        parts[index] = `"${arg}"`;
        out = replaceCall(out, call, `${fn}(${parts.join(",")})`);
      }
      from = call.start + fn.length;
    }
  }
  return out;
}

/** Застосовує всі підстановки до формули (без «=» теж можна, але зазвичай передають усю формулу). */
export function rewriteFormula(formula: string): string {
  if (!formula.startsWith("=")) return formula;
  let cur = formula;
  for (let i = 0; i < 40; i++) {
    const next = quoteAggregatorNames(expandOffset(expandAverageIfs(expandLambdaCall(expandLet(cur)))));
    if (next === cur) return next;
    cur = next;
  }
  return cur;
}

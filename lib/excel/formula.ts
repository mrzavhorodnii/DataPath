import { enGB, ruRU } from "hyperformula/i18n/languages";
import { rewriteFormula } from "./rewrite";

/**
 * Переклад запису формул між англійською та російською локалями Excel.
 * Рушій завжди рахує за англійським записом (`=SUM(A1,B1)`), а користувач бачить і вводить
 * формули у вибраній локалі (`=СУММ(A1;B1)`, десяткова кома).
 */
export type Locale = "en" | "ru";

type Dictionary = { functions: Record<string, string>; errors: Record<string, string> };
const EN = enGB as unknown as Dictionary;
const RU = ruRU as unknown as Dictionary;

const normalize = (s: string) => s.toUpperCase().replace(/Х/g, "X"); // кирилична «Х» → латинська X

const toRu = new Map<string, string>();
const toEn = new Map<string, string>();
for (const [id, enName] of Object.entries(EN.functions)) {
  const ruName = RU.functions[id];
  if (!ruName) continue;
  toRu.set(normalize(enName), ruName);
  toEn.set(normalize(ruName), enName);
}
// Функції, яких немає в пакеті HyperFormula, але які ми реалізуємо самі (див. lib/excel/custom-functions.ts).
export const CUSTOM_FUNCTIONS: Record<string, string> = {
  CONCAT: "СЦЕП",
  SWITCH: "ПЕРЕКЛЮЧ",
  DATEDIF: "РАЗНДАТ",
  AGGREGATE: "АГРЕГАТ",
  XMATCH: "ПОИСКПОЗX",
  INDIRECT: "ДВССЫЛ",
  AVERAGEIFS: "СРЗНАЧЕСЛИМН",
  TEXTBEFORE: "ТЕКСТДО",
  TEXTAFTER: "ТЕКСТПОСЛЕ",
  TEXTSPLIT: "ТЕКСТРАЗД",
  SORTBY: "СОРТПО",
  CHOOSECOLS: "ВЫБОРСТОЛБЦОВ",
  MODE: "МОДА",
  "MODE.SNGL": "МОДА.ОДН",
  RANK: "РАНГ",
  "RANK.EQ": "РАНГ.РВ",
  FORECAST: "ПРЕДСКАЗ",
  "FORECAST.LINEAR": "ПРЕДСКАЗ.ЛИНЕЙН",
  TREND: "ТЕНДЕНЦИЯ",
  // Нові функції Excel 365 у російській локалі мають свої англійські назви.
  FILTER: "ФИЛЬТР",
  UNIQUE: "УНИК",
  SORT: "СОРТ",
  SEQUENCE: "ПОСЛЕД",
  VSTACK: "VSTACK",
  HSTACK: "HSTACK",
  GROUPBY: "GROUPBY",
  PIVOTBY: "PIVOTBY",
  LET: "LET",
  LAMBDA: "LAMBDA",
};
for (const [enName, ruName] of Object.entries(CUSTOM_FUNCTIONS)) {
  toRu.set(normalize(enName), ruName);
  toEn.set(normalize(ruName), enName);
}
// Звичні російські назви, які пишуть інакше, ніж у пакеті HyperFormula.
const RU_ALIASES: Record<string, string> = { "ПРОСМОТРX": "XLOOKUP", "ЕСЛИ.ОШИБКА": "IFERROR" };
for (const [ru, en] of Object.entries(RU_ALIASES)) toEn.set(normalize(ru), en);

const ru = (s: string) => toRu.get(normalize(s));
const en = (s: string) => toEn.get(normalize(s));

const IDENT_START = /[A-Za-zА-Яа-яЁё_]/;
const IDENT_PART = /[A-Za-zА-Яа-яЁё0-9_.]/;

/** Перекладає формулу. Не-формули (без «=») повертаються без змін. */
export function translateFormula(formula: string, from: Locale, to: Locale): string {
  if (from === to || !formula.startsWith("=")) return formula;
  let out = "";
  let i = 0;
  while (i < formula.length) {
    const ch = formula[i];

    // Рядкові літерали не чіпаємо: "" всередині — екранована лапка.
    if (ch === '"') {
      let j = i + 1;
      while (j < formula.length) {
        if (formula[j] === '"') {
          if (formula[j + 1] === '"') j += 2;
          else break;
        } else j++;
      }
      out += formula.slice(i, j + 1);
      i = j + 1;
      continue;
    }

    // Ідентифікатор: функція (якщо далі «(») або логічна константа.
    if (IDENT_START.test(ch)) {
      let j = i + 1;
      while (j < formula.length && IDENT_PART.test(formula[j])) j++;
      const word = formula.slice(i, j);
      let k = j;
      while (formula[k] === " ") k++;
      if (formula[k] === "(") {
        const translated = from === "ru" ? en(word) : ru(word);
        out += translated ?? word;
      } else if (from === "en" && /^(TRUE|FALSE)$/i.test(word)) {
        out += word.toUpperCase() === "TRUE" ? "ИСТИНА" : "ЛОЖЬ";
      } else if (from === "ru" && /^(ИСТИНА|ЛОЖЬ)$/i.test(word)) {
        out += word.toUpperCase() === "ИСТИНА" ? "TRUE" : "FALSE";
      } else {
        out += word; // посилання на клітинку, діапазон або ім’я
      }
      i = j;
      continue;
    }

    if (from === "ru" && ch === ";") {
      out += ",";
    } else if (from === "en" && ch === ",") {
      out += ";";
    } else if (from === "ru" && ch === "," && /\d/.test(formula[i - 1] ?? "") && /\d/.test(formula[i + 1] ?? "")) {
      out += "."; // десяткова кома
    } else if (from === "en" && ch === "." && /\d/.test(formula[i - 1] ?? "") && /\d/.test(formula[i + 1] ?? "")) {
      out += ",";
    } else {
      out += ch;
    }
    i++;
  }
  return out;
}

/** Перекладає введення користувача в канонічний (англійський) запис для рушія. */
export function toCanonical(input: string, locale: Locale): string {
  if (locale === "en") return input;
  if (input.startsWith("=")) return translateFormula(input, "ru", "en");
  // «1,5» у російській локалі — число 1.5, «25,5%» — відсоток.
  return /^[+-]?\d+,\d+%?$/.test(input.trim()) ? input.trim().replace(",", ".") : input;
}

/** Показує канонічний запис у вибраній локалі. */
export function fromCanonical(input: string, locale: Locale): string {
  return locale === "en" ? input : translateFormula(input, "en", "ru");
}

/** Текст помилки в локалі: `#DIV/0!` → `#ДЕЛ/0!`. */
export function localizeError(canonical: string, locale: Locale): string {
  if (locale === "en") return canonical;
  const id = Object.keys(EN.errors).find((k) => EN.errors[k] === canonical);
  return (id && RU.errors[id]) || canonical;
}

export function functionNameCount() {
  return toRu.size;
}

/* ---------- Логічні константи ---------- */

function outsideStrings(formula: string, fn: (chunk: string) => string) {
  return formula
    .split(/("(?:[^"]|"")*")/)
    .map((part, i) => (i % 2 ? part : fn(part)))
    .join("");
}

/**
 * В Excel TRUE и FALSE можна писати без дужок, а HyperFormula вимагає TRUE() і FALSE().
 * Ця функція приводить формулу до вигляду, зрозумілого рушію.
 */
function toEnginePlain(formula: string): string {
  if (!formula.startsWith("=")) return formula;
  return outsideStrings(formula, (c) => c.replace(/\b(TRUE|FALSE)\b(?!\s*\()/gi, (m) => `${m.toUpperCase()}()`));
}

export function toEngineFormula(formula: string): string {
  return rewriteFormula(toEnginePlain(formula));
}
/** Без підстановок LET/OFFSET: потрібна, щоб зрозуміти, чи змінювалася формула під час підготовки для рушія. */
toEngineFormula.plain = toEnginePlain;

/** Зворотне перетворення для показу користувачу: TRUE() → TRUE. */
export function fromEngineFormula(formula: string): string {
  if (!formula.startsWith("=")) return formula;
  return outsideStrings(formula, (c) => c.replace(/\b(TRUE|FALSE)\(\s*\)/gi, (m) => m.slice(0, m.indexOf("(")).toUpperCase()));
}

/** Англійська назва функції за її назвою в будь-якій локалі (для перевірок уроків); невідома — undefined. */
export function canonicalFunctionName(word: string): string | undefined {
  const key = normalize(word);
  if (toRu.has(key)) return enGBName(key);
  return toEn.get(key);
}
const enGBName = (key: string) => [...toRu.keys()].find((k) => k === key) ?? key;

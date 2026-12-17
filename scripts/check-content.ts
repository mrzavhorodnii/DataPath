/**
 * Перевірка контенту: запускається перед збіркою (`bun run check:content`).
 * Ловить биті посилання між уроками, невідомі терміни глосарія і повторювані id квізів.
 */
import { getAllLessons, getLesson, getLessonById } from "../lib/content";
import { getAllExercises } from "../lib/exercises/load";
import { GLOSSARY } from "../lib/glossary";
import { CHEATSHEETS } from "../lib/cheatsheets";
import { MODULES, isModuleSlug, type ModuleSlug } from "../lib/modules";
import { extractFlashcards, extractQuizzes, extractSandboxes } from "./lib/mdx-extract";
import { findWindowFilterIssues } from "./lib/sql-lint";
import fs from "node:fs";
import path from "node:path";

const errors: string[] = [];
const glossaryIds = new Set(GLOSSARY.map((g) => g.id));
const lessons = getAllLessons();
const exercises = getAllExercises();

/** Модуль → він сам і всі модулі, які потрібно пройти до нього (за requires). */
const reachable = new Map<ModuleSlug, Set<ModuleSlug>>();
const collect = (slug: ModuleSlug, into: Set<ModuleSlug>) => {
  if (into.has(slug)) return into;
  into.add(slug);
  for (const r of MODULES.find((m) => m.slug === slug)?.requires ?? []) collect(r, into);
  return into;
};
for (const m of MODULES) reachable.set(m.slug, collect(m.slug, new Set()));

// Підказка довжиною: скільки питань модуля, де правильний варіант — єдиний найдовший.
const longestCorrect = new Map<string, [number, number]>();

for (const meta of lessons) {
  const lesson = getLesson(meta.module, meta.slug)!;
  const where = lesson.id;

  for (const ref of lesson.prerequisites) {
    const pre = getLessonById(ref);
    if (!pre) errors.push(`${where}: prerequisites → урок «${ref}» не знайдено`);
    // Пререквізит — з того самого модуля раніше за порядком або з модуля, який граф ставить перед цим.
    else if (pre.module === lesson.module ? pre.order >= lesson.order : !reachable.get(lesson.module)?.has(pre.module)) {
      errors.push(`${where}: prerequisites → «${ref}» не йде раніше за графом модулів (lib/modules.ts, requires)`);
    }
  }
  for (const ref of lesson.related) {
    if (!getLessonById(ref)) errors.push(`${where}: related → урок «${ref}» не знайдено`);
  }

  for (const m of lesson.source.matchAll(/<Glossary\s+term="([^"]+)"/g)) {
    if (!glossaryIds.has(m[1])) errors.push(`${where}: термін «${m[1]}» відсутній у data/glossary.json`);
  }

  // Внутрішні посилання виду [текст](/module/lesson#anchor)
  for (const m of lesson.source.matchAll(/\]\((\/[^)\s#]*)(?:#[^)]*)?\)/g)) {
    const [module, slug] = m[1].split("/").filter(Boolean);
    const ok = module && isModuleSlug(module) && (!slug || getLesson(module, slug));
    if (!ok && !["/", "/glossary", "/datasets", "/playground", "/cheatsheets"].includes(m[1])) {
      errors.push(`${where}: зламане внутрішнє посилання ${m[1]}`);
    }
  }

  // Завдання, на які посилається урок, мають існувати й мати відповідний тип.
  const exerciseTypes = { SqlExercise: "sql", PandasExercise: "python", ExcelExercise: "excel" } as const;
  for (const m of lesson.source.matchAll(/<(SqlExercise|PandasExercise|ExcelExercise)\s+id="([^"]+)"/g)) {
    const ex = exercises.get(m[2]);
    if (!ex) errors.push(`${where}: завдання «${m[2]}» не знайдено в data/exercises`);
    else if (ex.type !== exerciseTypes[m[1] as keyof typeof exerciseTypes]) errors.push(`${where}: завдання «${m[2]}» має тип ${ex.type}, а використовується як ${m[1]}`);
  }

  // Завдання уроку йдуть від легких до складних: у кожному блоці поспіль рівні не спадають.
  for (const run of lesson.source.matchAll(/(?:<(?:SqlExercise|PandasExercise|ExcelExercise)\s+id="[^"]+"\s*\/>\s*)+/g)) {
    const levels = [...run[0].matchAll(/id="([^"]+)"/g)].map((m) => exercises.get(m[1])?.level ?? 0);
    if (levels.some((lv, i) => i > 0 && lv < levels[i - 1])) errors.push(`${where}: завдання йдуть не за зростанням складності (${levels.join(", ")}) — відсортуйте від легких до складних`);
  }

  // Шаблон уроку (розділ 5 ТЗ): підсумки і міні-квіз із 3–5 питань.
  if (!/^##\s+Підсумки\s*$/m.test(lesson.source)) errors.push(`${where}: немає розділу «## Підсумки»`);
  try {
    const quizzes = extractQuizzes(lesson.source);
    if (quizzes.length === 0) errors.push(`${where}: немає міні-квіза <Quiz>`);
    for (const q of quizzes) {
      const at = `${where}, квіз «${q.id}» (рядок ${q.line})`;
      if (!q.id) errors.push(`${at}: потрібен id`);
      if (!Array.isArray(q.questions) || q.questions.length < 3 || q.questions.length > 5) {
        errors.push(`${at}: у квізі має бути від 3 до 5 питань`);
        continue;
      }
      const positions = new Set<string>();
      q.questions.forEach((item, i) => {
        const n = `${at}, питання ${i + 1}`;
        if (typeof item.question !== "string" || !item.question.trim()) errors.push(`${n}: порожній текст питання`);
        if (!Array.isArray(item.options) || item.options.length < 2 || item.options.length > 6) errors.push(`${n}: потрібно від 2 до 6 варіантів`);
        if (typeof item.explanation !== "string" || item.explanation.trim().length < 10) errors.push(`${n}: потрібне пояснення до відповіді`);
        const answers = Array.isArray(item.answer) ? item.answer : [item.answer];
        if (!answers.length || answers.some((a) => !Number.isInteger(a) || a < 0 || a >= (item.options?.length ?? 0))) errors.push(`${n}: відповідь поза діапазоном варіантів`);
        if (new Set(answers).size !== answers.length) errors.push(`${n}: повторювані відповіді`);
        if (Array.isArray(item.options) && new Set(item.options).size !== item.options.length) errors.push(`${n}: однакові варіанти відповіді`);
        positions.add(JSON.stringify(item.answer));
        if (Array.isArray(item.options) && answers.length === 1) {
          const lens = item.options.map((o) => String(o).length);
          const max = Math.max(...lens);
          const stat = longestCorrect.get(meta.module) ?? [0, 0];
          if (lens[answers[0]] === max && lens.filter((x) => x === max).length === 1) stat[0]++;
          stat[1]++;
          longestCorrect.set(meta.module, stat);
        }
      });
      if (q.questions.length >= 3 && positions.size === 1) errors.push(`${at}: правильна відповідь завжди на одній позиції — перемішайте варіанти`);
    }
    for (const f of extractFlashcards(lesson.source)) {
      if (!Array.isArray(f.cards) || f.cards.length < 2 || f.cards.some((c) => !c.front?.trim() || !c.back?.trim())) errors.push(`${where}, картки «${f.id}»: потрібно щонайменше дві заповнені картки`);
    }
  } catch (e) {
    errors.push(`${where}: не вдалося розібрати квіз або картки — ${(e as Error).message}`);
  }

  const seen = new Set<string>();
  for (const m of lesson.source.matchAll(/<(?:Quiz|Flashcards)\s[^>]*?\bid="([^"]+)"/g)) {
    if (seen.has(m[1])) errors.push(`${where}: повторюваний id інтерактива «${m[1]}»`);
    seen.add(m[1]);
  }
}

// Правильну відповідь не можна вгадати за довжиною: не більше 35% питань модуля.
for (const [module, [longest, total]] of longestCorrect) {
  if (total >= 10 && longest / total > 0.35) {
    errors.push(`модуль «${module}»: у ${longest} з ${total} питань квізів правильний варіант — найдовший (${Math.round((100 * longest) / total)}%, допустимо до 35%) — подовжіть неправильні варіанти`);
  }
}

// Глосарій: не менше 300 термінів, унікальні id, коректні перехресні посилання.
{
  if (GLOSSARY.length < 300) errors.push(`глосарій: потрібно не менше 300 термінів, зараз ${GLOSSARY.length}`);
  for (const g of GLOSSARY) {
    if (!/^[a-z0-9-]+$/.test(g.id)) errors.push(`глосарій «${g.id}»: id лише з латиниці, цифр і дефісів`);
    for (const s of g.see ?? []) {
      if (s === g.id) errors.push(`глосарій «${g.id}»: посилання на себе`);
      else if (!glossaryIds.has(s)) errors.push(`глосарій «${g.id}»: «Див. також» веде на неіснуючий термін «${s}»`);
    }
  }
  if (glossaryIds.size !== GLOSSARY.length) errors.push("глосарій: повторювані id");
}

// Шпаргалки: унікальні slug, посилання на існуючі уроки.
{
  const slugs = new Set<string>();
  for (const sh of CHEATSHEETS) {
    if (slugs.has(sh.slug)) errors.push(`шпаргалки: повторюваний slug «${sh.slug}»`);
    slugs.add(sh.slug);
    for (const id of sh.lessons) if (!lessons.some((l) => l.id === id)) errors.push(`шпаргалка «${sh.slug}»: немає уроку «${id}»`);
    if (sh.sections.length === 0) errors.push(`шпаргалка «${sh.slug}»: немає розділів`);
  }
}

// Банк питань для співбесіди (data/interview/questions.json).
{
  const file = path.join(process.cwd(), "data", "interview", "questions.json");
  const topics = new Set(["sql", "python", "stats", "metrics", "excel", "bi", "product", "behavioral"]);
  const bank = JSON.parse(fs.readFileSync(file, "utf8")) as { id: string; topic: string; level: number; q: string; a: string }[];
  if (bank.length < 200) errors.push(`банк питань: потрібно не менше 200 питань, зараз ${bank.length}`);
  const ids = new Set<string>();
  for (const x of bank) {
    if (ids.has(x.id)) errors.push(`банк питань: повторюваний id «${x.id}»`);
    ids.add(x.id);
    if (!topics.has(x.topic)) errors.push(`банк питань «${x.id}»: невідома тема «${x.topic}»`);
    if (![1, 2, 3].includes(x.level)) errors.push(`банк питань «${x.id}»: level має бути 1, 2 або 3`);
    if (!x.q?.trim() || !x.a?.trim()) errors.push(`банк питань «${x.id}»: порожнє питання або відповідь`);
  }
}

const orders = new Map<string, string>();
for (const l of lessons) {
  const key = `${l.module}:${l.order}`;
  if (orders.has(key)) errors.push(`${l.id}: order ${l.order} вже зайнятий уроком ${orders.get(key)}`);
  orders.set(key, l.id);
}

// SQL-завдання, де умова вимагає сортування, перевіряє й порядок рядків: інакше несортована відповідь зарахується.
for (const ex of exercises.values()) {
  if (ex.type === "sql" && /відсортуйте/i.test(ex.statement) && !ex.ordered) {
    errors.push(`завдання «${ex.id}»: в умові є «відсортуйте», але немає "ordered": true`);
  }
  if (ex.type === "python" && ex.sql && /відсортуйте/i.test(ex.sql.statement ?? ex.statement) && !ex.sql.ordered) {
    errors.push(`завдання «${ex.id}» (sql): в умові є «відсортуйте», але немає "ordered": true`);
  }
}

// Модуль вимагає (через граф requires) модулі, мовою яких написані його завдання:
// інакше за дорожньою картою його можна почати, ще не вміючи розв’язувати власні завдання.
{
  const needs = (ex: (typeof exercises extends Map<string, infer E> ? E : never)): ModuleSlug | null =>
    ex.type === "sql" ? "sql" : ex.type === "excel" ? "sheets" : ex.datasets.length || /\bpd\.|import pandas/.test(ex.solution) ? "pandas" : "python";
  for (const meta of lessons) {
    const lesson = getLesson(meta.module, meta.slug)!;
    for (const m of lesson.source.matchAll(/<(?:SqlExercise|PandasExercise|ExcelExercise)\s+id="([^"]+)"/g)) {
      const ex = exercises.get(m[1]);
      const need = ex && needs(ex);
      if (need && need !== meta.module && !reachable.get(meta.module)?.has(need)) {
        errors.push(`модуль «${meta.module}»: завдання «${ex!.id}» (${meta.id}) вимагає модуль «${need}», але його немає в requires (lib/modules.ts)`);
      }
    }
  }
}

// Фільтр за періодом в одному SELECT із вікном виконується раніше за вікно: наростаючий підсумок і LAG втрачають минулі періоди.
// Вікно рахують у підзапиті або CTE, а період відбирають зовні; задуманий фільтр до вікна позначають словом «навмисно».
{
  const report = (where: string, sql: string) => {
    const cols = [...new Set(findWindowFilterIssues(sql).map((i) => i.column))];
    if (cols.length) errors.push(`${where}: фільтр за «${cols.join("», «")}» стоїть в одному SELECT із вікном і виконається раніше за нього — порахуйте вікно в CTE і фільтруйте зовні (або поясніть коментарем «навмисно»)`);
  };
  for (const ex of exercises.values()) {
    if (ex.type === "sql") {
      report(`завдання «${ex.id}»`, ex.solution);
      if (ex.altSolution) report(`завдання «${ex.id}», друге розв’язання`, ex.altSolution);
    } else if (ex.type === "python" && ex.sql) {
      report(`завдання «${ex.id}» (sql)`, ex.sql.solution);
      if (ex.sql.altSolution) report(`завдання «${ex.id}» (sql), друге розв’язання`, ex.sql.altSolution);
    }
  }
  for (const meta of lessons) {
    for (const snip of extractSandboxes(getLesson(meta.module, meta.slug)!.source)) {
      if (snip.kind !== "PythonSandbox") report(`${meta.id}:${snip.line}`, snip.code);
    }
  }
}

// Завдання, на які ніхто не посилається (ні уроки, ні сторінки застосунку) — імовірно, забуті.
const sources = [
  ...lessons.map((l) => getLesson(l.module, l.slug)!.source),
  ...walk(path.join(process.cwd(), "app")).filter((f) => f.endsWith(".tsx")).map((f) => fs.readFileSync(f, "utf8")),
].join("\n");
const orphans = [...exercises.keys()].filter((id) => !sources.includes(`"${id}"`));
// Завдання без посилань з уроків не помилка: усі вони доступні в тренажерах пісочниць.
void orphans;

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

if (errors.length) {
  console.error(`Знайдено проблем у контенті: ${errors.length}\n` + errors.map((e) => `  ✗ ${e}`).join("\n"));
  process.exit(1);
}
console.log(`Контент у порядку: ${lessons.length} уроків, ${GLOSSARY.length} термінів глосарія, ${exercises.size} завдань.`);

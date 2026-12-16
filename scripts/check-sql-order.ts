/**
 * Перевірка «в уроці лише пройдене»: приклади, завдання і квізи SQL-курсу не мають використовувати
 * можливості, які розбираються в пізніших уроках.
 *
 *   bun run check:sql-order                       — за порядком уроків із frontmatter
 *   bun run check:sql-order -- --plan план.json   — за проєктним порядком (список slug)
 *   bun run check:sql-order -- --prose            — додатково показати згадки в тексті уроків
 */
import fs from "node:fs";
import { getAllLessons, getLesson } from "../lib/content";
import { getAllExercises } from "../lib/exercises/load";
import { detectFeatures, detectInlineCode, type FeatureHit } from "./lib/sql-features";
import { extractFlashcards, extractQuizzes, extractSandboxes } from "./lib/mdx-extract";

const args = process.argv.slice(2);
const planPath = args[args.indexOf("--plan") + 1];
const showProse = args.includes("--prose");
const summary = args.includes("--summary");

let slugs = getAllLessons().filter((l) => l.module === "sql").sort((a, b) => a.order - b.order).map((l) => l.slug);
if (args.includes("--plan")) slugs = JSON.parse(fs.readFileSync(planPath, "utf8"));
const index = new Map(slugs.map((s, i) => [s, i]));
const idx = (slug: string) => index.get(slug) ?? 999;

const exercises = getAllExercises();
interface Problem { lesson: string; where: string; hit: FeatureHit; severity: "код" | "текст" }
const problems: Problem[] = [];

function check(lesson: string, where: string, hits: FeatureHit[], severity: Problem["severity"] = "код") {
  const here = idx(lesson);
  for (const h of hits) if (idx(h.intro) > here) problems.push({ lesson, where, hit: h, severity });
}

const stripFences = (s: string) => s.replace(/```[\s\S]*?```/g, " ");

for (const slug of slugs) {
  const lesson = getLesson("sql", slug);
  if (!lesson) continue;
  const src = lesson.source;

  for (const snip of extractSandboxes(src)) {
    if (snip.kind === "PythonSandbox") continue;
    check(slug, `пісочниця, рядок ${snip.line}`, detectFeatures(snip.code));
  }
  for (const m of src.matchAll(/```sql[^\n]*\n([\s\S]*?)```/g)) {
    const line = src.slice(0, m.index).split("\n").length;
    check(slug, `блок коду, рядок ${line}`, detectFeatures(m[1]));
  }
  for (const m of src.matchAll(/<SqlExercise\s+id="([^"]+)"/g)) {
    const ex = exercises.get(m[1]);
    if (!ex || ex.type !== "sql") continue;
    check(slug, `задача ${ex.id} (решение)`, detectFeatures(ex.solution));
    check(slug, `задача ${ex.id} (заготовка)`, detectFeatures(ex.starter));
    check(slug, `задача ${ex.id} (условие/подсказки)`, detectInlineCode([ex.statement, ...ex.hints, ex.explanation].join("\n")), "текст");
  }
  try {
    for (const q of extractQuizzes(src)) {
      const text = q.questions.map((x) => [x.question, ...x.options, x.explanation].join("\n")).join("\n");
      check(slug, `квиз ${q.id}`, detectInlineCode(text), "текст");
    }
    for (const f of extractFlashcards(src)) check(slug, `карточки ${f.id}`, detectInlineCode(f.cards.map((c) => `${c.front}\n${c.back}`).join("\n")), "текст");
  } catch {
    /* помилки розбору ловить check:content */
  }
  if (showProse) {
    const prose = stripFences(src.replace(/<(SqlSandbox|ExplainVisualizer|PythonSandbox|Quiz|Flashcards)[\s\S]*?\n\/>/g, " "));
    check(slug, "текст урока", detectInlineCode(prose), "текст");
  }
}

if (summary) {
  const byLesson = new Map<string, number>();
  for (const p of problems) byLesson.set(p.lesson, (byLesson.get(p.lesson) ?? 0) + 1);
  for (const slug of slugs) console.log(`${String(idx(slug) + 1).padStart(2)} ${slug.padEnd(32)} ${byLesson.get(slug) ?? 0}`);
}
let lastLesson = "";
for (const p of problems) {
  if (!summary) {
    if (p.lesson !== lastLesson) console.log(`\n# ${idx(p.lesson) + 1}. ${p.lesson}`);
    lastLesson = p.lesson;
    console.log(`  [${p.severity}] ${p.where}: ${p.hit.label}  (вводиться в «${p.hit.intro}», №${idx(p.hit.intro) + 1})`);
  }
}
const code = problems.filter((p) => p.severity === "код").length;
console.log(`\nПорушень: у коді ${code}, у тексті ${problems.length - code}.`);
process.exit(code ? 1 : 0);

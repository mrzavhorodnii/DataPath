/**
 * Перевірка «в уроці лише пройдене» для модулів Python, Pandas, статистики і метрик: приклади, завдання й квізи не мають
 * використовувати конструкції, які розбираються в пізніших уроках (карта — scripts/lib/python-features.ts).
 *
 *   bun run check:python-order
 */
import { getAllLessons, getLesson } from "../lib/content";
import { getAllExercises } from "../lib/exercises/load";
import { ALLOW, detectPy, detectPyInline, withoutStarter, type PyHit } from "./lib/python-features";
import { extractQuizzes, extractSandboxes } from "./lib/mdx-extract";

const lessons = getAllLessons().filter((l) => ["python", "pandas", "statistics", "metrics"].includes(l.module));
const index = new Map(lessons.map((l, i) => [l.id, i]));
const exercises = getAllExercises();
const problems: string[] = [];

const unknown = new Set<string>();

function check(lessonId: string, where: string, hits: PyHit[]) {
  const here = index.get(lessonId)!;
  const seen = new Set<string>();
  for (const h of hits) {
    if (ALLOW[lessonId]?.includes(h.feature)) continue;
    const at = index.get(h.intro);
    if (at === undefined) {
      unknown.add(h.intro);
      continue;
    }
    if (at > here && !seen.has(h.feature)) {
      seen.add(h.feature);
      problems.push(`${lessonId}, ${where}: «${h.feature}» вводиться пізніше, у ${h.intro} — ${h.line.slice(0, 90)}`);
    }
  }
}

/**
 * Практика уроку розбита за рівнями: «### Рівень N» і під ним лише завдання цього рівня.
 * У кожному уроці є всі три рівні: розминка (не менше двох завдань), поєднання тем (не менше двох) і завдання складніше.
 */
function checkLevels(lessonId: string, source: string) {
  const start = source.indexOf("## Практика");
  const end = source.indexOf("## Перевірте себе");
  if (start < 0 || end < start) {
    problems.push(`${lessonId}: немає розділу «Практика» перед «Перевірте себе»`);
    return;
  }
  const counts = { 1: 0, 2: 0, 3: 0 } as Record<number, number>;
  let current = 0;
  for (const m of source.slice(start, end).matchAll(/^### Рівень (\d)|<\w+Exercise\s+id="([^"]+)"/gm)) {
    if (m[1]) {
      if (Number(m[1]) !== current + 1) problems.push(`${lessonId}: рівні практики йдуть не за порядком`);
      current = Number(m[1]);
      continue;
    }
    const ex = exercises.get(m[2]);
    if (!ex) continue;
    if (ex.level !== current) problems.push(`${lessonId}: завдання ${ex.id} рівня ${ex.level} стоїть у блоці «Рівень ${current}»`);
    counts[ex.level]++;
  }
  if (counts[1] < 2 || counts[2] < 2 || counts[3] < 1) problems.push(`${lessonId}: завдань за рівнями ${counts[1]}/${counts[2]}/${counts[3]}, потрібно щонайменше 2/2/1`);
}

for (const meta of lessons) {
  const lesson = getLesson(meta.module, meta.slug)!;
  for (const snip of extractSandboxes(lesson.source)) {
    if (snip.kind === "PythonSandbox") check(lesson.id, `пісочниця, рядок ${snip.line}`, detectPy(snip.code));
  }
  for (const m of lesson.source.matchAll(/```python[^\n]*\n([\s\S]*?)```/g)) {
    check(lesson.id, `блок коду, рядок ${lesson.source.slice(0, m.index).split("\n").length}`, detectPy(m[1]));
  }
  for (const m of lesson.source.matchAll(/<(PandasExercise|SqlExercise)\s+id="([^"]+)"/g)) {
    const ex = exercises.get(m[2]);
    if (!ex) continue;
    if (ex.type === "python") {
      check(lesson.id, `завдання ${ex.id}`, detectPy(withoutStarter(ex.solution, ex.starter)));
      check(lesson.id, `завдання ${ex.id} (підказки)`, detectPyInline(ex.hints.join("\n")));
      // Умова і стартовий код теж написані лише пройденим: учень читає їх до розв’язання.
      check(lesson.id, `завдання ${ex.id} (умова)`, detectPyInline(ex.statement));
      check(lesson.id, `завдання ${ex.id} (стартовий код)`, detectPy(ex.starter));
      check(lesson.id, `завдання ${ex.id} (розбір)`, detectPyInline(ex.explanation));
    } else if (ex.type === "sql" && ex.python) {
      const py = ex.python;
      check(lesson.id, `завдання ${ex.id} (python)`, detectPy(withoutStarter(py.solution, py.starter)));
      check(lesson.id, `завдання ${ex.id} (python підказки)`, detectPyInline(py.hints.join("\n")));
      check(lesson.id, `завдання ${ex.id} (python умова)`, detectPyInline(py.statement ?? ex.statement));
      check(lesson.id, `завдання ${ex.id} (python стартовий код)`, detectPy(py.starter));
      check(lesson.id, `завдання ${ex.id} (python розбір)`, detectPyInline(py.explanation ?? ex.explanation));
    }
  }
  checkLevels(lesson.id, lesson.source);
  for (const q of extractQuizzes(lesson.source)) {
    const text = q.questions.map((x) => [x.question, ...x.options].join("\n")).join("\n");
    check(lesson.id, `квіз ${q.id}`, detectPyInline(text));
  }
  for (const m of lesson.source.matchAll(/<Flashcards[\s\S]*?\/>/g)) check(lesson.id, "картки", detectPyInline(m[0]));
}

if (unknown.size) problems.push(`карта python-features посилається на неіснуючі уроки: ${[...unknown].join(", ")}`);

if (problems.length) {
  console.error(`Порушень порядку тем Python/Pandas: ${problems.length}\n` + problems.map((p) => `  ✗ ${p}`).join("\n"));
  process.exit(1);
}
console.log(`Порядок тем Python, Pandas, статистики і метрик у нормі: ${lessons.length} уроків.`);

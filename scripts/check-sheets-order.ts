import { getLesson, getModuleLessons } from "../lib/content";
import { getAllExercises } from "../lib/exercises/load";
import { isSheetsExercise } from "../lib/exercises/types";
import { extractExcelSimulators } from "./lib/mdx-extract";
import { detectSheetsFunctions } from "./lib/sheets-features";

const lessons = getModuleLessons("sheets");
const orders = new Map(lessons.map((lesson) => [lesson.slug, lesson.order]));
const exercises = getAllExercises();
const errors: string[] = [];

for (const meta of lessons) {
  const lesson = getLesson(meta.module, meta.slug)!;
  const formulas = [...lesson.source.matchAll(/^\s*(=[^\r\n]+)$|`(=[^`\r\n]+)`/gm)].map((match) => match[1] ?? match[2]);
  for (const simulator of extractExcelSimulators(lesson.source)) {
    formulas.push(...simulator.data.flat().filter((cell): cell is string => typeof cell === "string" && cell.startsWith("=")));
  }
  if (!/^## Практика$/m.test(lesson.source)) errors.push(`${meta.id}: додайте практику в Google Таблицях`);

  for (const [, id] of lesson.source.matchAll(/<ExcelExercise\s+id="([^"]+)"/g)) {
    const exercise = exercises.get(id);
    if (!exercise || !isSheetsExercise(exercise)) {
      errors.push(`${meta.id}: завдання ${id} має бути з банку Google Таблиць`);
      continue;
    }
    formulas.push(...Object.values(exercise.solution));
    formulas.push(...exercise.data.flat().filter((cell): cell is string => typeof cell === "string" && cell.startsWith("=")));
  }

  const functions = new Map(formulas.flatMap(detectSheetsFunctions).map((hit) => [hit.name, hit.intro]));
  for (const [name, intro] of functions) {
    if (!intro || !orders.has(intro)) errors.push(`${meta.id}: для ${name} потрібен вступний урок`);
    else if (orders.get(intro)! > meta.order) errors.push(`${meta.id}: ${name} вводиться в уроці ${intro}`);
  }
}

if (!lessons.length || errors.length) {
  console.error(errors.join("\n") || "Курс Google Таблиць не знайдено");
  process.exit(1);
}
console.log(`Порядок формул Google Таблиць перевірено: ${lessons.length} уроків.`);

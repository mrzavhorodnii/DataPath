import "server-only";
import CASES from "@/data/interview/mock-cases.json";
import { getAllLessons, getLesson } from "@/lib/content";
import type { ModuleSlug } from "@/lib/modules";
import { extractQuizzes } from "@/scripts/lib/mdx-extract";
import type { MockArea, MockCase, MockCatalog, MockQuestion } from "./mock-test";

const AREA_OF: Partial<Record<ModuleSlug, MockArea>> = {
  sql: "sql",
  python: "python",
  pandas: "python",
  statistics: "stats",
  metrics: "metrics",
  sheets: "excel",
};

/** Питання з однією правильною відповіддю з квізів уроків і кейси для пробного тесту. */
export function buildMockCatalog(): MockCatalog {
  const questions: MockQuestion[] = [];
  for (const meta of getAllLessons()) {
    const area = AREA_OF[meta.module];
    if (!area) continue;
    const lesson = getLesson(meta.module, meta.slug)!;
    for (const quiz of extractQuizzes(lesson.source)) {
      quiz.questions.forEach((q, i) => {
        if (Array.isArray(q.answer)) return;
        questions.push({
          id: `${lesson.id}#${quiz.id}:${i}`,
          area,
          level: lesson.level,
          question: q.question,
          options: q.options,
          answer: q.answer,
          explanation: q.explanation,
          lessonTitle: lesson.title,
          href: lesson.href,
        });
      });
    }
  }
  return { questions, cases: CASES as MockCase[] };
}

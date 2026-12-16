import "server-only";
import { getAllLessons, getLesson } from "@/lib/content";
import { getAllExercises } from "@/lib/exercises/load";
import { isSheetsExercise } from "@/lib/exercises/types";
import { detectSheetsFunctions } from "@/scripts/lib/sheets-features";
import { detectPy, withoutStarter } from "@/scripts/lib/python-features";
import { detectFeatures } from "@/scripts/lib/sql-features";

/**
 * Урок, після якого завдання «за пройденим»: для завдання з уроку — сам урок,
 * для завдання з банку — найпізніший за курсом урок серед тих, де вводяться конструкції, використані в розв’язку.
 */
export function buildExerciseGates(): Map<string, string | null> {
  const lessons = getAllLessons();
  const order = new Map(lessons.map((l, i) => [l.id, i]));
  const home = new Map<string, string>();
  for (const meta of lessons) {
    const src = getLesson(meta.module, meta.slug)!.source;
    for (const m of src.matchAll(/<(?:SqlExercise|PandasExercise|ExcelExercise)\s+id="([^"]+)"/g)) if (!home.has(m[1])) home.set(m[1], meta.id);
  }

  const first = (module: string) => lessons.find((l) => l.module === module)?.id ?? null;
  const latest = (ids: (string | null)[]) =>
    ids.filter((id): id is string => id !== null && order.has(id)).reduce<string | null>((best, id) => (best === null || order.get(id)! > order.get(best)! ? id : best), null);

  const gates = new Map<string, string | null>();
  for (const ex of getAllExercises().values()) {
    const own = home.get(ex.id);
    if (own) {
      gates.set(ex.id, own);
      continue;
    }
    // Не раніше першого уроку свого модуля: завдання на таблицях ShopFlow у Python — це вже Pandas.
    if (ex.type === "sql") gates.set(ex.id, latest([first("sql"), ...detectFeatures(ex.solution).map((h) => `sql/${h.intro}`)]));
    else if (ex.type === "python")
      gates.set(ex.id, latest([first(ex.datasets.length ? "pandas" : "python"), ...detectPy(withoutStarter(ex.solution, ex.starter)).map((h) => h.intro)]));
    else if (isSheetsExercise(ex)) {
      const hits = Object.values(ex.solution).flatMap(detectSheetsFunctions);
      gates.set(ex.id, latest([first("sheets"), ...hits.map((h) => h.intro ? `sheets/${h.intro}` : null)]));
    } else {
      gates.set(ex.id, null);
    }
  }
  return gates;
}

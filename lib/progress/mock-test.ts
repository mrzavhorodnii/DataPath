/**
 * Пробний тест: склад варіантів, добір питань і завдань, підрахунок результату.
 * Каталог (питання квізів і кейси) збирається під час збірки в /mock-test.json, завдання беруться з банку /exercises/*.json.
 */
import type { Exercise } from "@/lib/exercises/types";

export type MockVariant = "junior" | "middle";
export type MockArea = "sql" | "python" | "stats" | "metrics" | "excel";

export interface MockQuestion {
  /** `урок#квиз:номер` — як ключ питання в квізі уроку. */
  id: string;
  area: MockArea;
  /** Рівень уроку 1–3. */
  level: number;
  question: string;
  options: string[];
  answer: number;
  explanation: string;
  lessonTitle: string;
  href: string;
}

export interface MockCase {
  id: string;
  variant: MockVariant;
  title: string;
  prompt: string;
  rubric: string[];
  answer: string;
}

export interface MockCatalog {
  questions: MockQuestion[];
  cases: MockCase[];
}

export interface MockVariantConfig {
  title: string;
  minutes: number;
  /** Скільки питань брати з кожного напряму (усього 15). */
  quota: Record<MockArea, number>;
  /** Чи підходить питання варіанту. */
  fits: (q: MockQuestion) => boolean;
  sqlLevels: (1 | 2 | 3)[];
  pandasLevels: (1 | 2 | 3)[];
}

export const MOCK_VARIANTS: Record<MockVariant, MockVariantConfig> = {
  junior: {
    title: "Junior",
    minutes: 60,
    quota: { sql: 5, python: 3, stats: 3, metrics: 2, excel: 2 },
    fits: (q) => q.level <= 2,
    sqlLevels: [1, 2, 2],
    pandasLevels: [1, 2],
  },
  middle: {
    title: "Middle",
    minutes: 90,
    quota: { sql: 5, python: 3, stats: 3, metrics: 2, excel: 2 },
    fits: (q) => q.level >= 2,
    sqlLevels: [2, 3, 3],
    pandasLevels: [2, 3],
  },
};

/** Внесок розділів у підсумок: питання, SQL, Pandas, кейс. */
export const SECTION_WEIGHT = { mcq: 0.35, sql: 0.3, pandas: 0.2, case: 0.15 } as const;
export type MockSection = keyof typeof SECTION_WEIGHT;
export const SECTION_TITLE: Record<MockSection, string> = { mcq: "Питання", sql: "SQL", pandas: "Pandas", case: "Кейс за метриками" };
/** З якої частки тест вважається пройденим. */
export const PASS_SCORE = 0.7;

export function totalScore(sections: Record<MockSection, number>): number {
  return (Object.keys(SECTION_WEIGHT) as MockSection[]).reduce((sum, k) => sum + SECTION_WEIGHT[k] * sections[k], 0);
}

function shuffle<T>(list: T[], random: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export interface MockDraw {
  questions: MockQuestion[];
  sql: Exercise[];
  pandas: Exercise[];
  case: MockCase;
}

/**
 * Збирає варіант тесту. Завдання беруться з банку співбесід, спочатку ті, за які людина ще не бралася:
 * так тест ближчий до справжньої співбесіди, де умову бачиш уперше.
 */
export function drawMockTest(
  variant: MockVariant,
  catalog: MockCatalog,
  exercises: { sql: Exercise[]; python: Exercise[] },
  tried: (id: string) => boolean,
  random: () => number = Math.random,
): MockDraw {
  const cfg = MOCK_VARIANTS[variant];
  const questions = (Object.keys(cfg.quota) as MockArea[]).flatMap((area) =>
    shuffle(catalog.questions.filter((q) => q.area === area && cfg.fits(q)), random).slice(0, cfg.quota[area]),
  );

  const pick = (pool: Exercise[], levels: (1 | 2 | 3)[]) => {
    const taken = new Set<string>();
    return levels.flatMap((level) => {
      const same = shuffle(pool.filter((e) => e.interview && e.level === level && !taken.has(e.id)), random);
      const next = same.find((e) => !tried(e.id)) ?? same[0];
      if (!next) return [];
      taken.add(next.id);
      return [next];
    });
  };

  const cases = catalog.cases.filter((c) => c.variant === variant);
  return {
    questions,
    sql: pick(exercises.sql, cfg.sqlLevels),
    pandas: pick(exercises.python, cfg.pandasLevels),
    case: cases[Math.floor(random() * cases.length)],
  };
}

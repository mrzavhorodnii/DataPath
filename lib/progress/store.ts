"use client";

import { useEffect, useState } from "react";
import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";

export const STORAGE_KEY = "datapath:progress:v1";
const DATA_VERSION = 1;

/** Інтервали Лейтнера в днях для коробок 1…5. */
export const LEITNER_DAYS = [1, 2, 4, 8, 16] as const;

export interface QuizResult {
  best: number;
  total: number;
  attempts: number;
}

export interface ExerciseResult {
  solved: boolean;
  attempts: number;
  level: 1 | 2 | 3;
  ts: number;
}

export interface CardState {
  box: number;
  due: number;
}

export interface Miss {
  lesson: string;
  count: number;
}

export type InterviewVerdict = "known" | "unknown";

/** Найкращий результат пробного тесту одного варіанта й історія спроб. */
export interface MockTestResult {
  /** Найкраща частка правильних, 0…1. */
  best: number;
  attempts: { at: number; score: number; sections: Record<string, number> }[];
}

interface ProgressData {
  completed: Record<string, number>;
  quizzes: Record<string, QuizResult>;
  exercises: Record<string, ExerciseResult>;
  cards: Record<string, CardState>;
  notes: Record<string, string>;
  /** Помилки за уроками: id уроку → кількість непогашених помилок. Сума `misses` за уроком. */
  mistakes: Record<string, number>;
  /** Непогашені помилки за джерелами («quiz:<id>», «ex:<id>»): так помилки різних квізів і завдань не гасять одна одну. */
  misses: Record<string, Miss>;
  /** Самооцінка за питаннями банку співбесід: id питання → «знаю» / «повторити». */
  interview: Record<string, InterviewVerdict>;
  /** Позначки чек-листів готовності: ключ пункту → позначено. */
  checklist: Record<string, boolean>;
  /** Пробні тести: варіант (junior, middle) → результат. */
  mockTests: Record<string, MockTestResult>;
}

interface ProgressActions {
  completeLesson: (id: string) => void;
  uncompleteLesson: (id: string) => void;
  recordQuiz: (quizId: string, lessonId: string | undefined, correct: number, total: number) => void;
  recordExercise: (exerciseId: string, lessonId: string | undefined, level: 1 | 2 | 3, solved: boolean) => void;
  reviewCard: (cardKey: string, known: boolean) => void;
  setInterviewVerdict: (questionId: string, verdict: InterviewVerdict) => void;
  toggleChecklist: (key: string) => void;
  recordMockTest: (variant: string, score: number, sections: Record<string, number>) => void;
  setNote: (lessonId: string, text: string) => void;
  exportData: () => string;
  importData: (json: string) => { ok: true } | { ok: false; error: string };
  reset: () => void;
}

export type ProgressState = ProgressData & ProgressActions;

const emptyData = (): ProgressData => ({
  completed: {},
  quizzes: {},
  exercises: {},
  cards: {},
  notes: {},
  mistakes: {},
  misses: {},
  interview: {},
  checklist: {},
  mockTests: {},
});

const DATA_KEYS = Object.keys(emptyData()) as (keyof ProgressData)[];

/** localStorage може бути недоступний (приватний режим, заборона сайту) — тоді працюємо в пам’яті. */
function createSafeStorage(): StateStorage {
  const memory = new Map<string, string>();
  return {
    getItem: (name) => {
      try {
        return window.localStorage.getItem(name);
      } catch {
        return memory.get(name) ?? null;
      }
    },
    setItem: (name, value) => {
      try {
        window.localStorage.setItem(name, value);
      } catch {
        memory.set(name, value);
      }
    },
    removeItem: (name) => {
      try {
        window.localStorage.removeItem(name);
      } catch {
        memory.delete(name);
      }
    },
  };
}

function pickData(state: ProgressData): ProgressData {
  const out = emptyData();
  for (const k of DATA_KEYS) (out as unknown as Record<string, unknown>)[k] = state[k];
  return out;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** Перевірка значень усередині полів-словників: інакше пошкоджений файл імпорту збережеться й зламає сторінки прогресу. */
const ENTRY_CHECKS = {
  completed: isNumber,
  quizzes: (v) => isRecord(v) && isNumber(v.best) && isNumber(v.total) && isNumber(v.attempts),
  exercises: (v) => isRecord(v) && typeof v.solved === "boolean" && isNumber(v.attempts) && [1, 2, 3].includes(v.level as number) && isNumber(v.ts),
  cards: (v) => isRecord(v) && isNumber(v.box) && isNumber(v.due),
  notes: (v) => typeof v === "string",
  mistakes: isNumber,
  misses: (v) => isRecord(v) && typeof v.lesson === "string" && isNumber(v.count),
  interview: (v) => v === "known" || v === "unknown",
  checklist: (v) => typeof v === "boolean",
  mockTests: (v) =>
    isRecord(v) &&
    isNumber(v.best) &&
    v.best >= 0 &&
    v.best <= 1 &&
    Array.isArray(v.attempts) &&
    v.attempts.every((a) => isRecord(a) && isNumber(a.at) && isNumber(a.score) && isRecord(a.sections) && Object.values(a.sections).every(isNumber)),
} satisfies Record<string, (v: unknown) => boolean>;

/**
 * Перенесення прогресу при зміні адреси уроку.
 */
export const LESSON_ALIASES: Record<string, string> = {
  "sql/ab-testing": "statistics/ab-sql",
  "pandas/reading-data": "pandas/io-performance",
  "pandas/selecting": "pandas/selecting-filtering",
  "pandas/filtering": "pandas/selecting-filtering",
  "pandas/strings": "pandas/strings-json",
  "pandas/outliers": "pandas/missing-values",
  "pandas/resample-shift": "pandas/datetime",
  "pandas/new-columns": "pandas/features-pipelines",
  "pandas/cut-map-apply": "pandas/features-pipelines",
  "pandas/transform-filter": "pandas/window-groups",
  "pandas/concat-join": "pandas/concat-asof",
  "pandas/rank-cumsum": "pandas/window-groups",
  "pandas/case-cohorts": "pandas/case-shopflow",
  "pandas/case-funnel": "pandas/case-shopflow",
  "pandas/case-rfm-abc": "pandas/case-shopflow",
  "statistics/spread": "statistics/spread-outliers",
  "statistics/boxplot-outliers": "statistics/spread-outliers",
  "statistics/correlation-causation": "statistics/correlation-regression",
  "sheets/filters-views": "sheets/array-formulas",
  "sheets/tables-named-ranges": "sheets/pivot-tables",
  "sheets/importrange": "sheets/dashboard",
  "sheets/collaboration": "sheets/dashboard",
};

const renameKey = (key: string): string => {
  for (const [from, to] of Object.entries(LESSON_ALIASES)) {
    if (key === from) return to;
    for (const sep of ["#", ":"]) if (key.startsWith(from + sep)) return to + key.slice(from.length);
    if (key.startsWith(`quiz:${from}#`)) return key.replace(from, to);
  }
  return key;
};

const renameRecord = <T,>(rec: Record<string, T>): Record<string, T> => {
  const out: Record<string, T> = {};
  for (const [k, v] of Object.entries(rec)) out[renameKey(k)] = v;
  return out;
};

/** Переносить прогрес зі старих адрес уроків на нові; якщо переносити нічого, повертає ті самі об’єкти. */
export function migrateLessonIds<D extends Partial<ProgressData>>(data: D): D {
  const olds = Object.keys(LESSON_ALIASES);
  const touches = (keys: string[]) => keys.some((k) => olds.some((o) => k.includes(o)));
  const all = [
    ...Object.keys(data.completed ?? {}),
    ...Object.keys(data.quizzes ?? {}),
    ...Object.keys(data.cards ?? {}),
    ...Object.keys(data.mistakes ?? {}),
    ...Object.keys(data.notes ?? {}),
    ...Object.values(data.misses ?? {}).map((m) => m.lesson),
  ];
  if (!touches(all)) return data;
  return {
    ...data,
    ...(data.completed && { completed: renameRecord(data.completed) }),
    ...(data.quizzes && { quizzes: renameRecord(data.quizzes) }),
    ...(data.cards && { cards: renameRecord(data.cards) }),
    ...(data.mistakes && { mistakes: renameRecord(data.mistakes) }),
    ...(data.notes && { notes: renameRecord(data.notes) }),
    ...(data.misses && {
      misses: Object.fromEntries(Object.entries(data.misses).map(([k, m]) => [renameKey(k), { ...m, lesson: renameKey(m.lesson) }])),
    }),
  };
}

export function validateImport(raw: unknown): ProgressData | string {
  if (!isRecord(raw) || !isRecord(raw.data)) return "Файл не схожий на експорт прогресу DataPath.";
  if (raw.version !== DATA_VERSION) return "Непідтримувана версія файлу прогресу.";
  const d = raw.data;
  const out = emptyData();
  for (const [k, check] of Object.entries(ENTRY_CHECKS)) {
    const value = d[k];
    if (value === undefined) continue;
    if (!isRecord(value) || !Object.values(value).every(check)) return `Поле «${k}» пошкоджено.`;
    (out as unknown as Record<string, unknown>)[k] = value;
  }
  return migrateLessonIds(out);
}

export const useProgress = create<ProgressState>()(
  persist(
    (set, get) => {
      /** Записує кількість помилок джерела `key` і перераховує підсумок за уроком. */
      const settle = (s: ProgressData, key: string, lessonId: string | undefined, count: number): Partial<ProgressData> => {
        if (!lessonId) return {};
        const misses = { ...s.misses };
        if (count > 0) misses[key] = { lesson: lessonId, count };
        else delete misses[key];
        const total = Object.values(misses).reduce((sum, m) => (m.lesson === lessonId ? sum + m.count : sum), 0);
        const mistakes = { ...s.mistakes };
        if (total > 0) mistakes[lessonId] = total;
        else delete mistakes[lessonId];
        return { misses, mistakes };
      };

      return {
        ...emptyData(),

        completeLesson: (id) =>
          set((s) =>
            s.completed[id]
              ? s
              : { completed: { ...s.completed, [id]: Date.now() } },
          ),

        uncompleteLesson: (id) =>
          set((s) => {
            if (!s.completed[id]) return s;
            const completed = { ...s.completed };
            delete completed[id];
            return { completed };
          }),

        recordQuiz: (quizId, lessonId, correct, total) =>
          set((s) => {
            const prev = s.quizzes[quizId];
            const best = Math.max(prev?.best ?? 0, correct);
            const wrong = total - correct;
            return {
              quizzes: { ...s.quizzes, [quizId]: { best, total, attempts: (prev?.attempts ?? 0) + 1 } },
              // Помилки квізу — за останньою спробою: ідеальне проходження їх гасить.
              ...settle(s, `quiz:${quizId}`, lessonId, wrong),
            };
          }),

        recordExercise: (exerciseId, lessonId, level, solved) =>
          set((s) => {
            const prev = s.exercises[exerciseId];
            const wasSolved = prev?.solved ?? false;
            const key = `ex:${exerciseId}`;
            return {
              exercises: {
                ...s.exercises,
                [exerciseId]: { solved: wasSolved || solved, attempts: (prev?.attempts ?? 0) + 1, level, ts: Date.now() },
              },
              // Помилки завдання — невдалі спроби, доки його не розв’язано.
              ...settle(s, key, lessonId, wasSolved || solved ? 0 : (s.misses[key]?.count ?? 0) + 1),
            };
          }),

        reviewCard: (cardKey, known) =>
          set((s) => {
            const prev = s.cards[cardKey] ?? { box: 0, due: 0 };
            const box = known ? Math.min(prev.box + 1, LEITNER_DAYS.length) : 1;
            const due = Date.now() + LEITNER_DAYS[box - 1] * 86_400_000;
            return {
              cards: { ...s.cards, [cardKey]: { box, due } },
            };
          }),

        setInterviewVerdict: (questionId, verdict) =>
          set((s) => ({ interview: { ...s.interview, [questionId]: verdict } })),

        toggleChecklist: (key) =>
          set((s) => {
            const checklist = { ...s.checklist };
            if (checklist[key]) delete checklist[key];
            else checklist[key] = true;
            return { checklist };
          }),

        recordMockTest: (variant, score, sections) =>
          set((s) => {
            const prev = s.mockTests[variant];
            return {
              mockTests: {
                ...s.mockTests,
                [variant]: {
                  best: Math.max(prev?.best ?? 0, score),
                  attempts: [...(prev?.attempts ?? []), { at: Date.now(), score, sections }].slice(-20),
                },
              },
            };
          }),

        setNote: (lessonId, text) =>
          set((s) => {
            const notes = { ...s.notes };
            if (text.trim()) notes[lessonId] = text;
            else delete notes[lessonId];
            return { notes };
          }),

        exportData: () =>
          JSON.stringify({ version: DATA_VERSION, exportedAt: new Date().toISOString(), data: pickData(get()) }, null, 2),

        importData: (json) => {
          let parsed: unknown;
          try {
            parsed = JSON.parse(json);
          } catch {
            return { ok: false, error: "Файл не є коректним JSON." };
          }
          const result = validateImport(parsed);
          if (typeof result === "string") return { ok: false, error: result };
          set(result);
          return { ok: true };
        },

        reset: () => set(emptyData()),
      };
    },
    {
      name: STORAGE_KEY,
      version: DATA_VERSION,
      storage: createJSONStorage(createSafeStorage),
      skipHydration: true,
      partialize: (s) => pickData(s),
      // У старих збереженнях можуть залишитися поля цільового плану та вибору BI-курсу — беремо лише відомі.
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Record<string, unknown>;
        const known = Object.fromEntries(DATA_KEYS.filter((k) => k in p).map((k) => [k, p[k]]));
        return { ...current, ...known };
      },
    },
  ),
);

/** true після того, як стан прочитано з localStorage (завжди false на сервері й при першому рендері). */
export function useHydrated() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    if (useProgress.persist.hasHydrated()) setHydrated(true);
    return useProgress.persist.onFinishHydration(() => setHydrated(true));
  }, []);
  return hydrated;
}

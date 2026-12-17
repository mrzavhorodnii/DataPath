/** Формат завдань у data/exercises/*.json. */

interface BaseExercise {
  /** Глобально унікальний id, наприклад `sql-select-basics-01`. */
  id: string;
  level: 1 | 2 | 3;
  title: string;
  /** Умова. Абзаци розділяються порожнім рядком, `код` виділяється зворотними лапками. */
  statement: string;
  /** Три підказки від навідної до майже готового розв’язку. */
  hints: [string, string, string];
  /** Розбір розв’язку: відкривається після спроби. */
  explanation: string;
  /** Тема для розділу «слабкі місця». */
  topic?: string;
  /** Завдання з реальних співбесід — показується з позначкою. */
  interview?: boolean;
  /**
   * Відповідь — нуль або порожній результат, і це задумано. Без позначки verify вважає такий еталон підозрілим:
   * нуль часто дають і неправильні розв’язки (наприклад, NOT IN при NULL у підзапиті).
   */
  allowZero?: boolean;
}

export interface SqlExerciseVariant {
  dataset: "shopflow" | "toy" | "empty";
  writable?: boolean;
  /** Умова для SQL-режиму (якщо відрізняється від Pandas-умови форматом відповіді чи змінними). */
  statement?: string;
  starter: string;
  solution: string;
  altSolution?: string;
  hints: [string, string, string];
  explanation?: string;
  ordered?: boolean;
  checkColumnNames?: boolean;
  /**
   * Завдання з генератором випадкових чисел (симуляція / бутстреп / перестановки):
   * у PostgreSQL і NumPy різні генератори, тому verify перевіряє обидва еталони незалежно без побітового збігу.
   */
  independentSeed?: boolean;
}

export interface PythonExerciseVariant {
  datasets: string[];
  /** Умова для Python/Pandas-режиму (якщо відрізняється від SQL-умови форматом відповіді). */
  statement?: string;
  starter: string;
  solution: string;
  altSolution?: string;
  hints: [string, string, string];
  explanation?: string;
  ordered?: boolean;
  checkColumnNames?: boolean;
  independentSeed?: boolean;
}

export interface SqlExerciseData extends BaseExercise {
  type: "sql";
  dataset: "shopflow" | "toy" | "empty";
  /**
   * Завдання на зміну даних: у користувача своя копія бази, а перевірка йде на свіжій копії —
   * увесь скрипт виконується з нуля, і порівнюється результат останнього оператора, що повертає рядки.
   */
  writable?: boolean;
  starter: string;
  solution: string;
  /**
   * Другий розв’язок, написаний іншим способом (наприклад, через підзапит замість вікна).
   * verify проганяє його через ту саму автоперевірку, що й відповідь учня: якщо він не збігся з еталоном,
   * помилка в одному з двох розв’язків.
   */
  altSolution?: string;
  /** Чи важливий порядок рядків. */
  ordered?: boolean;
  /** Чи перевіряти назви стовпців. */
  checkColumnNames?: boolean;
  /** Альтернативний режим розв’язання на Python (Pandas). */
  python?: PythonExerciseVariant;
}

export interface PythonExerciseData extends BaseExercise {
  type: "python";
  /** Таблиці ShopFlow, які будуть доступні як DataFrame з тими самими назвами. */
  datasets: string[];
  starter: string;
  /** Еталонний код; результат має опинитися в змінній `result`. */
  solution: string;
  /** Другий розв’язок іншим способом; verify звіряє його з еталоном тією самою автоперевіркою, що й відповідь учня. */
  altSolution?: string;
  ordered?: boolean;
  /** Для Pandas за замовчуванням назви стовпців перевіряються. */
  checkColumnNames?: boolean;
  /** Альтернативний режим розв’язання на SQL (PostgreSQL). */
  sql?: SqlExerciseVariant;
}

export interface ExcelExerciseData extends BaseExercise {
  type: "excel";
  /** Вихідна таблиця: рядки як на аркуші, формули починаються з «=» (в англійському записі). */
  data: (string | number | null)[][];
  /** Заголовки стовпців і рядків беруться з координат аркуша; клітинки лише для читання у форматі A1. */
  readOnly?: string[];
  /** Клітинки, в які потрібно ввести формули, наприклад `E2:E6`. */
  answerRange: string;
  /** Еталонні формули (англійський запис) для клітинок відповіді. */
  solution: Record<string, string>;
  /** Вимагати формулу, а не готове число. За замовчуванням — так. */
  requireFormula?: boolean;
  /** Формати відображення: діапазон → формат. */
  formats?: Record<string, "percent" | "money" | "int" | "fixed2" | "date">;
  /** Очікувані значення клітинок відповіді: перевіряються при verify (описка в еталоні не пройде непоміченою). */
  expected?: Record<string, number | string | boolean>;
}

export type Exercise = SqlExerciseData | PythonExerciseData | ExcelExerciseData;
export type DualExerciseData =
  | (PythonExerciseData & { sql: SqlExerciseVariant })
  | (SqlExerciseData & { python: PythonExerciseVariant });

export function hasDualMode(exercise: Exercise): exercise is DualExerciseData {
  return (exercise.type === "python" && Boolean(exercise.sql)) || (exercise.type === "sql" && Boolean(exercise.python));
}

export function toSqlExercise(exercise: DualExerciseData): SqlExerciseData {
  if (exercise.type === "sql") return exercise;
  const v = exercise.sql;
  return {
    id: exercise.id,
    type: "sql",
    level: exercise.level,
    title: exercise.title,
    topic: exercise.topic,
    interview: exercise.interview,
    allowZero: exercise.allowZero,
    statement: v.statement ?? exercise.statement,
    hints: v.hints,
    explanation: v.explanation ?? exercise.explanation,
    dataset: v.dataset,
    writable: v.writable,
    starter: v.starter,
    solution: v.solution,
    altSolution: v.altSolution,
    ordered: v.ordered,
    checkColumnNames: v.checkColumnNames,
  };
}

export function toPythonExercise(exercise: DualExerciseData): PythonExerciseData {
  if (exercise.type === "python") return exercise;
  const v = exercise.python;
  return {
    id: exercise.id,
    type: "python",
    level: exercise.level,
    title: exercise.title,
    topic: exercise.topic,
    interview: exercise.interview,
    allowZero: exercise.allowZero,
    statement: v.statement ?? exercise.statement,
    hints: v.hints,
    explanation: v.explanation ?? exercise.explanation,
    datasets: v.datasets,
    starter: v.starter,
    solution: v.solution,
    altSolution: v.altSolution,
    ordered: v.ordered,
    checkColumnNames: v.checkColumnNames,
  };
}

export type TrainerKind = Exercise["type"] | "sheets";

export const isSheetsExercise = (exercise: Exercise): exercise is ExcelExerciseData & { id: `gs-${string}` } =>
  exercise.type === "excel" && exercise.id.startsWith("gs-");

/** Завдання в банку тренажера: плюс урок, після якого воно «за пройденим» (див. lib/exercises/gates.ts). */
export type TrainerExercise = Exercise & { gate: string | null };

export const EXERCISE_LEVEL_LABEL = { 1: "Легка", 2: "Середня", 3: "Складна" } as const;

import "server-only";
import fs from "node:fs";
import path from "node:path";
import type { Exercise } from "./types";

const DIR = path.join(process.cwd(), "data", "exercises");
let cache: Map<string, Exercise> | null = null;
let cacheSignature = "";

/** У режимі розробки файли завдань редагують «на льоту»: відбиток теки скидає кеш. */
function dirSignature(): string {
  if (!fs.existsSync(DIR)) return "";
  return fs
    .readdirSync(DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => `${f}:${fs.statSync(path.join(DIR, f)).mtimeMs}`)
    .join("|");
}

function validate(ex: Exercise, file: string) {
  const where = `data/exercises/${file}: завдання «${ex.id}»`;
  if (!ex.id || !/^[a-z0-9-]+$/.test(ex.id)) throw new Error(`${where}: id має складатися з латиниці, цифр і дефісів`);
  if (![1, 2, 3].includes(ex.level)) throw new Error(`${where}: level має бути 1, 2 або 3`);
  if (!ex.title || !ex.statement || !ex.explanation) throw new Error(`${where}: потрібні title, statement і explanation`);
  if (!Array.isArray(ex.hints) || ex.hints.length !== 3) throw new Error(`${where}: потрібно рівно три підказки`);
  if (ex.type === "sql" || ex.type === "python") {
    if (!ex.starter && ex.starter !== "") throw new Error(`${where}: потрібен starter`);
    if (!ex.solution?.trim()) throw new Error(`${where}: потрібен solution`);
  }
  if (ex.type === "python" && ex.sql) {
    const v = ex.sql;
    if (!["shopflow", "toy", "empty"].includes(v.dataset)) throw new Error(`${where}: sql.dataset має бути shopflow, toy або empty`);
    if (!v.starter && v.starter !== "") throw new Error(`${where}: потрібен sql.starter`);
    if (!v.solution?.trim()) throw new Error(`${where}: потрібен sql.solution`);
    if (!Array.isArray(v.hints) || v.hints.length !== 3) throw new Error(`${where}: потрібно рівно три sql.hints`);
  }
  if (ex.type === "sql" && ex.python) {
    const v = ex.python;
    if (!Array.isArray(v.datasets)) throw new Error(`${where}: потрібен масив python.datasets`);
    if (!v.starter && v.starter !== "") throw new Error(`${where}: потрібен python.starter`);
    if (!v.solution?.trim()) throw new Error(`${where}: потрібен python.solution`);
    if (!Array.isArray(v.hints) || v.hints.length !== 3) throw new Error(`${where}: потрібно рівно три python.hints`);
  }
  if (ex.type === "excel" && (!ex.data?.length || !ex.answerRange || !ex.solution)) {
    throw new Error(`${where}: для Excel потрібні data, answerRange і solution`);
  }
}

export function getAllExercises(): Map<string, Exercise> {
  if (process.env.NODE_ENV === "development") {
    const signature = dirSignature();
    if (signature !== cacheSignature) {
      cache = null;
      cacheSignature = signature;
    }
  }
  if (cache) return cache;
  const map = new Map<string, Exercise>();
  if (fs.existsSync(DIR)) {
    for (const file of fs.readdirSync(DIR).filter((f) => f.endsWith(".json")).sort()) {
      const list = JSON.parse(fs.readFileSync(path.join(DIR, file), "utf8")) as Exercise[];
      for (const ex of list) {
        validate(ex, file);
        if (map.has(ex.id)) throw new Error(`data/exercises/${file}: id «${ex.id}» повторюється`);
        map.set(ex.id, ex);
      }
    }
  }
  cache = map;
  return map;
}

export function getExercise<T extends Exercise["type"]>(id: string, type: T): Extract<Exercise, { type: T }> {
  const ex = getAllExercises().get(id);
  if (!ex) throw new Error(`Завдання «${id}» не знайдено в data/exercises/*.json`);
  if (ex.type !== type) throw new Error(`Завдання «${id}» має тип «${ex.type}», а використовується як «${type}»`);
  return ex as Extract<Exercise, { type: T }>;
}

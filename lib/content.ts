import "server-only";
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import GithubSlugger from "github-slugger";
import { MODULES, getModule, type ModuleSlug } from "./modules";

const CONTENT_DIR = path.join(process.cwd(), "content");

export interface LessonMeta {
  /** `module/slug` — стабільний ідентифікатор для прогресу й посилань. */
  id: string;
  module: ModuleSlug;
  slug: string;
  title: string;
  /** Порядок усередині модуля. */
  order: number;
  /** Розділ для групування в бічній панелі, наприклад «1.2 Вибірка даних». */
  section: string;
  minutes: number;
  level: 1 | 2 | 3;
  summary: string;
  /** id уроків, які варто пройти до цього. */
  prerequisites: string[];
  /** id пов’язаних уроків в інших модулях. */
  related: string[];
  href: string;
}

export interface Heading {
  depth: 2 | 3;
  text: string;
  id: string;
}

export interface Lesson extends LessonMeta {
  source: string;
  headings: Heading[];
}

const metaCache = new Map<ModuleSlug, LessonMeta[]>();
const sourceCache = new Map<string, Lesson>();
const signatureCache = new Map<ModuleSlug, string>();

/** У режимі розробки уроки редагують «на льоту»: відбиток теки (файли й час зміни) скидає кеш. */
function dirSignature(module: ModuleSlug): string {
  const dir = path.join(CONTENT_DIR, module);
  if (!fs.existsSync(dir)) return "";
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".mdx"))
    .map((f) => `${f}:${fs.statSync(path.join(dir, f)).mtimeMs}`)
    .join("|");
}

function fail(file: string, message: string): never {
  throw new Error(`[content] ${path.relative(process.cwd(), file)}: ${message}`);
}

function requireString(data: Record<string, unknown>, key: string, file: string) {
  const value = data[key];
  if (typeof value !== "string" || !value.trim()) fail(file, `у frontmatter потрібне поле "${key}" (рядок)`);
  return value.trim();
}

function requireNumber(data: Record<string, unknown>, key: string, file: string) {
  const value = data[key];
  if (typeof value !== "number" || !Number.isFinite(value)) fail(file, `у frontmatter потрібне поле "${key}" (число)`);
  return value;
}

function stringList(value: unknown, key: string, file: string): string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.some((v) => typeof v !== "string")) {
    fail(file, `поле "${key}" має бути списком рядків`);
  }
  return value as string[];
}

function slugFromFile(fileName: string) {
  return fileName.replace(/\.mdx$/, "").replace(/^\d+-/, "");
}

/** Очищає заголовок markdown/MDX до того самого тексту, який побачить rehype-slug. */
function headingText(raw: string) {
  return raw
    .replace(/\s+\{#[^}]+\}\s*$/, "")
    .replace(/<[^>]+>/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/(^|[\s(])_([^_]+)_(?=[\s).,:;!?]|$)/g, "$1$2") // _курсив_, але не snake_case
    .replace(/[*`]/g, "")
    .trim();
}

export function extractHeadings(source: string): Heading[] {
  const slugger = new GithubSlugger();
  const headings: Heading[] = [];
  let fence: string | null = null;

  for (const line of source.split("\n")) {
    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
    if (fenceMatch) {
      if (!fence) fence = fenceMatch[1][0];
      else if (fenceMatch[1][0] === fence) fence = null;
      continue;
    }
    if (fence) continue;

    const m = line.match(/^(#{1,3})\s+(.+?)\s*#*\s*$/);
    if (!m) continue;
    const text = headingText(m[2]);
    const id = slugger.slug(text);
    if (m[1].length === 1) continue;
    headings.push({ depth: m[1].length as 2 | 3, text, id });
  }
  return headings;
}

function readLessonFile(module: ModuleSlug, fileName: string): Lesson {
  const file = path.join(CONTENT_DIR, module, fileName);
  let parsed: matter.GrayMatterFile<string>;
  try {
    parsed = matter(fs.readFileSync(file, "utf8"));
  } catch (e) {
    fail(file, `помилка YAML у frontmatter: ${(e as Error).message.split("\n")[0]}. Значення з двокрапкою та лапками беріть у подвійні лапки.`);
  }
  const { data, content } = parsed;
  const slug = slugFromFile(fileName);
  const level = requireNumber(data, "level", file);
  if (level !== 1 && level !== 2 && level !== 3) fail(file, `"level" має бути 1, 2 або 3`);

  return {
    id: `${module}/${slug}`,
    module,
    slug,
    title: requireString(data, "title", file),
    order: requireNumber(data, "order", file),
    section: requireString(data, "section", file),
    minutes: requireNumber(data, "minutes", file),
    level,
    summary: requireString(data, "summary", file),
    prerequisites: stringList(data.prerequisites, "prerequisites", file),
    related: stringList(data.related, "related", file),
    href: `/${module}/${slug}`,
    source: content,
    headings: extractHeadings(content),
  };
}

function loadModule(module: ModuleSlug): Lesson[] {
  const dir = path.join(CONTENT_DIR, module);
  if (!fs.existsSync(dir)) return [];
  const lessons = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".mdx"))
    .map((f) => readLessonFile(module, f))
    .sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug));

  const seen = new Set<string>();
  for (const l of lessons) {
    if (seen.has(l.slug)) throw new Error(`[content] дублікат уроку ${l.id}`);
    seen.add(l.slug);
    sourceCache.set(l.id, l);
  }
  return lessons;
}

function toMeta(lesson: Lesson): LessonMeta {
  const meta: Partial<Lesson> = { ...lesson };
  delete meta.source;
  delete meta.headings;
  return meta as LessonMeta;
}

export function getModuleLessons(module: ModuleSlug): LessonMeta[] {
  if (process.env.NODE_ENV === "development") {
    const signature = dirSignature(module);
    if (signatureCache.get(module) !== signature) {
      for (const lesson of metaCache.get(module) ?? []) sourceCache.delete(lesson.id);
      metaCache.delete(module);
      signatureCache.set(module, signature);
    }
  }
  let metas = metaCache.get(module);
  if (!metas) {
    metas = loadModule(module).map(toMeta);
    metaCache.set(module, metas);
  }
  return metas;
}

export function getAllLessons(): LessonMeta[] {
  return MODULES.flatMap((m) => getModuleLessons(m.slug));
}

export function getLesson(module: ModuleSlug, slug: string): Lesson | undefined {
  getModuleLessons(module);
  return sourceCache.get(`${module}/${slug}`);
}

export function getLessonById(id: string): LessonMeta | undefined {
  const [module, slug] = id.split("/");
  if (!module || !slug || !getModule(module)) return undefined;
  const lesson = getLesson(module as ModuleSlug, slug);
  return lesson ? toMeta(lesson) : undefined;
}

export function getAdjacentLessons(lesson: LessonMeta) {
  const lessons = getAllLessons();
  const index = lessons.findIndex((l) => l.id === lesson.id);
  return { prev: lessons[index - 1], next: index < 0 ? undefined : lessons[index + 1] };
}

export function groupBySection(lessons: LessonMeta[]) {
  const groups: { title: string; lessons: LessonMeta[] }[] = [];
  for (const lesson of lessons) {
    const last = groups.at(-1);
    if (last?.title === lesson.section) last.lessons.push(lesson);
    else groups.push({ title: lesson.section, lessons: [lesson] });
  }
  return groups;
}

/** Грубо перетворює MDX на простий текст для пошукового індексу. */
export function toPlainText(source: string) {
  return source
    .replace(/^(import|export)\s.+$/gm, " ")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\$\$[\s\S]*?\$\$/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\{[^{}]*\}/g, " ")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`|~$-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

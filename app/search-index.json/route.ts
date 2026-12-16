import { getAllLessons, getLesson, toPlainText } from "@/lib/content";
import { CHEATSHEETS } from "@/lib/cheatsheets";
import { GLOSSARY } from "@/lib/glossary";
import { getModule } from "@/lib/modules";
import type { SearchEntry } from "@/lib/search";

export const dynamic = "force-static";

const TEXT_LIMIT = 6000;

export function GET() {
  const entries: SearchEntry[] = [];

  for (const meta of getAllLessons()) {
    const lesson = getLesson(meta.module, meta.slug);
    if (!lesson) continue;
    entries.push({
      id: lesson.id,
      kind: "lesson",
      title: lesson.title,
      module: lesson.module,
      moduleTitle: getModule(lesson.module)?.title ?? lesson.module,
      url: lesson.href,
      summary: lesson.summary,
      headings: lesson.headings.map((h) => h.text).join(" · "),
      text: toPlainText(lesson.source).slice(0, TEXT_LIMIT),
    });
  }

  for (const g of GLOSSARY) {
    entries.push({
      id: `glossary/${g.id}`,
      kind: "glossary",
      title: g.term,
      module: "glossary",
      moduleTitle: "Глосарій",
      url: `/glossary#${g.id}`,
      summary: g.definition,
      headings: g.en,
      text: g.definition,
    });
  }

  for (const sh of CHEATSHEETS) {
    entries.push({
      id: `cheatsheet/${sh.slug}`,
      kind: "cheatsheet",
      title: `Шпаргалка: ${sh.title}`,
      module: sh.module,
      moduleTitle: "Шпаргалки",
      url: `/cheatsheets/${sh.slug}`,
      summary: sh.subtitle,
      headings: sh.sections.map((x) => x.title).join(" · "),
      text: sh.sections.flatMap((x) => (x.rows ?? []).map(([c, t]) => `${c} ${t}`)).join(" "),
    });
  }

  return Response.json(entries);
}

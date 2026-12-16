import glossaryData from "@/data/glossary.json";

export interface GlossaryEntry {
  id: string;
  term: string;
  en: string;
  definition: string;
  /** Тема для фільтра в глосарії. */
  topic: string;
  /** Перехресні посилання: id споріднених термінів. */
  see?: string[];
}

export const GLOSSARY = (glossaryData as GlossaryEntry[])
  .slice()
  .sort((a, b) => a.term.localeCompare(b.term, "uk"));

const byId = new Map(GLOSSARY.map((g) => [g.id, g]));

export function getGlossaryEntry(id: string) {
  return byId.get(id);
}

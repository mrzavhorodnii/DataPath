import { permanentRedirect } from "next/navigation";

const REPLACEMENTS: Record<string, string> = {
  "interface-cells": "interface-cells",
  "data-formats": "data-types-import",
  "formulas-basics": "formulas-basics",
  references: "references",
  "names-tables": "tables-named-ranges",
  logic: "logic-errors",
  "conditional-aggregation": "conditional-aggregation",
  "sumproduct-subtotal": "conditional-aggregation",
  errors: "logic-errors",
  vlookup: "lookups",
  "index-match": "lookups",
  xlookup: "lookups",
  "indirect-offset": "references",
  "text-functions": "text-cleaning",
  "text-modern": "text-cleaning",
  dates: "dates",
  "pivot-tables": "pivot-tables",
  "pivot-advanced": "pivot-tables",
  "conditional-formatting-validation": "validation-formatting",
  charts: "charts",
  "dynamic-arrays": "array-formulas",
  stats: "formulas-basics",
  "power-query": "query-basics",
  "data-model-dax": "data-studio",
  dashboard: "dashboard",
  "what-if": "dashboard",
  shortcuts: "interface-cells",
  "case-report": "case-report",
  crosswalk: "query-basics",
};

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(REPLACEMENTS).map((lesson) => ({ lesson }));
}

export default async function LegacyExcelLesson({ params }: { params: Promise<{ lesson: string }> }) {
  const { lesson } = await params;
  permanentRedirect(REPLACEMENTS[lesson] ? `/sheets/${REPLACEMENTS[lesson]}` : "/sheets");
}

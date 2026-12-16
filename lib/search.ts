export type SearchEntry = {
  id: string;
  kind: "lesson" | "glossary" | "cheatsheet";
  title: string;
  module: string;
  moduleTitle: string;
  url: string;
  summary: string;
  headings: string;
  text: string;
}

export const SEARCH_INDEX_URL = "/search-index.json";

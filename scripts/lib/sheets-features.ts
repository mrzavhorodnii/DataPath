const FUNCTIONS_BY_LESSON: Record<string, string[]> = {
  "data-types-import": ["ISNUMBER", "VALUE"],
  "formulas-basics": ["SUM", "COUNT", "COUNTA", "ROUND", "MIN", "MAX", "AVERAGE"],
  "logic-errors": ["IF", "AND", "OR", "IFS", "SWITCH", "IFNA", "IFERROR", "ISNA"],
  "conditional-aggregation": ["SUMIF", "SUMIFS", "COUNTIF", "COUNTIFS", "AVERAGEIF", "AVERAGEIFS", "SUMPRODUCT", "MAXIFS"],
  "text-cleaning": ["LOWER", "UPPER", "TRIM", "CLEAN", "SUBSTITUTE", "CHAR", "SPLIT", "REGEXMATCH", "REGEXEXTRACT", "REGEXREPLACE", "TEXTJOIN", "JOIN", "LEFT", "RIGHT", "MID", "LEN", "PROPER", "FIND", "SEARCH", "TEXT"],
  dates: ["DATE", "YEAR", "MONTH", "DAY", "EOMONTH", "EDATE", "WEEKDAY", "ISOWEEKNUM", "TODAY", "DATEDIF", "WORKDAY", "NETWORKDAYS"],
  lookups: ["XLOOKUP", "VLOOKUP", "INDEX", "MATCH"],
  "array-formulas": ["SUBTOTAL", "ARRAYFORMULA", "FILTER", "SORT", "UNIQUE", "ROWS", "COUNTUNIQUE", "COUNTUNIQUEIFS", "VSTACK", "HSTACK"],
  "query-basics": ["QUERY", "LET", "LAMBDA", "MAP", "BYROW", "REDUCE"],
  dashboard: ["SPARKLINE", "IMPORTRANGE"],
  "case-report": ["RANK", "RANK.EQ"],
};

const introOf = new Map(Object.entries(FUNCTIONS_BY_LESSON).flatMap(([lesson, functions]) =>
  functions.map((name) => [name, lesson] as const),
));

/** Знаходить виклики функцій у формулі, пропускаючи рядкові літерали та імена аркушів у лапках. */
export function detectSheetsFunctions(formula: string): { name: string; intro?: string }[] {
  const code = formula.replace(/"(?:[^"]|"")*"|'(?:[^']|'')*'/g, "");
  const names = new Set(Array.from(code.matchAll(/\b([a-z][a-z0-9_.]*)\s*\(/gi), (match) => match[1].toUpperCase()));
  return [...names].map((name) => ({ name, intro: introOf.get(name) }));
}

/**
 * Карта «конструкція Python або Pandas → урок, де вона вводиться». Потрібна для перевірки порядку тем
 * (`bun run check:python-order`): у прикладах, завданнях і квізах уроку не можна використовувати те, що
 * розбирається пізніше. Уроки вказуються як `модуль/slug`; модулі python і pandas йдуть підряд.
 */

export interface PyFeature {
  name: string;
  re: RegExp;
  intro: string;
  /** Метод Pandas: у коді без Pandas (рядки, дати, NumPy) не перевіряється — у них є методи з такими самими назвами. */
  pandas?: boolean;
}

export const PY_FEATURES: PyFeature[] = [
  // Python: основи
  { name: "None/True/False", re: /\b(None|True|False)\b/, intro: "python/variables-types" },
  { name: "приведення типів", re: /(?<![.\w])(int|float|str|bool)\(/, intro: "python/variables-types" },
  { name: "type/repr/abs/len", re: /(?<![.\w])(type|repr|abs|len)\(/, intro: "python/variables-types" },
  { name: "f-рядок", re: /\b[fF]""/, intro: "python/variables-types" },
  { name: "методи рядків", re: /\.(upper|lower|strip|lstrip|rstrip|title|startswith|endswith)\(/, intro: "python/variables-types" },
  { name: "порівняння й логіка", re: /==|!=|<=|>=|\b(and|or|not|is)\b/, intro: "python/variables-types" },
  // Списки і кортежі
  { name: "список", re: /(^|[=(,:\s])\[/, intro: "python/lists-tuples" },
  { name: "індекс", re: /[\w)\]]\[-?\d+\]/, intro: "python/lists-tuples" },
  { name: "методи списку", re: /\.(append|extend|insert|pop|sort|reverse|copy)\(/, intro: "python/lists-tuples" },
  { name: "split/join", re: /\.(split|join)\(/, intro: "python/lists-tuples" },
  { name: "sum/min/max/sorted", re: /(?<![.\w])(sum|min|max|sorted|reversed|list|tuple)\(/, intro: "python/lists-tuples" },
  { name: "розпаковування", re: /^\s*\w+\s*,\s*\w+[\w\s,]*=(?!=)/, intro: "python/lists-tuples" },
  // Умови, цикли
  { name: "складене присвоєння", re: /\S\s*(\+|-|\*|\/)=/, intro: "python/conditions-loops" },
  { name: "break/continue", re: /^\s*(break|continue)\s*$/m, intro: "python/conditions-loops" },
  { name: "for", re: /^\s*for\s+[^\n]*\bin\b[^\n]*:\s*(#.*)?$/m, intro: "python/conditions-loops" },
  { name: "if", re: /^\s*(if|elif)\s+[^\n]*:\s*(#.*)?$/m, intro: "python/conditions-loops" },
  { name: "while", re: /^\s*while\s+[^\n]*:/m, intro: "python/conditions-loops" },
  { name: "умовний вираз", re: /\bif\b[^\n:]*\belse\b/, intro: "python/conditions-loops" },
  { name: "enumerate", re: /\benumerate\(/, intro: "python/conditions-loops" },
  { name: "zip", re: /\bzip\(/, intro: "python/conditions-loops" },
  { name: "range", re: /\brange\(/, intro: "python/conditions-loops" },
  // Словники і множини
  { name: "словник", re: /\{\s*(""|\w+)\s*:(?![.,>\d])|(=|\()\s*\{\s*\}/, intro: "python/dicts-sets" },
  { name: "доступ за ключем", re: /\w\[""\]/, intro: "python/dicts-sets" },
  { name: "методи словника", re: /\.(get|items|keys|values|setdefault)\(/, intro: "python/dicts-sets" },
  { name: "множина", re: /(?<![.\w])(set|dict)\(|\{\s*(-?\d+|"")\s*,/, intro: "python/dicts-sets" },
  { name: "key=", re: /\bkey=/, intro: "python/dicts-sets" },
  // Зрізи і генератори
  { name: "зріз", re: /[\w)\]]\[[^[\]\n]*:[^[\]\n]*\]/, intro: "python/slices-comprehensions" },
  { name: "генератор списку", re: /[[{(][^\]\n]*\bfor\b\s+\w[^\]\n]*\bin\b/, intro: "python/slices-comprehensions" },
  { name: "any/all", re: /\b(any|all)\(/, intro: "python/slices-comprehensions" },
  { name: "def", re: /^\s*def\s+\w+\(/m, intro: "python/functions" },
  { name: "lambda", re: /\blambda\b/, intro: "python/lambda-functional" },
  { name: "map/filter", re: /(?<![.\w])(map|filter)\(/, intro: "python/lambda-functional" },
  { name: "import", re: /^\s*(import\s+\w|from\s+[\w.]+\s+import\b)/, intro: "python/modules-imports" },
  { name: "date/timedelta", re: /(?<![.\w])(date|datetime|timedelta)\(/, intro: "python/datetime-collections" },
  { name: "Counter/defaultdict", re: /\b(Counter|defaultdict|namedtuple)\(/, intro: "python/datetime-collections" },
  { name: "random", re: /\brandom\.\w+\(/, intro: "python/math-statistics-json-csv" },
  { name: "csv/StringIO", re: /\b(csv\.\w+|io\.StringIO)\b/, intro: "python/math-statistics-json-csv" },
  { name: "pathlib", re: /(?<![.\w])(Path|PurePosixPath)\(/, intro: "python/files" },
  { name: "json", re: /\bjson\.(loads|dumps|load|dump)\(/, intro: "python/math-statistics-json-csv" },
  { name: "with open", re: /^\s*with\s+open\(/m, intro: "python/files" },
  { name: "try/except", re: /^\s*try:\s*$/m, intro: "python/errors" },
  { name: "raise/assert", re: /^\s*(raise|assert)\b/m, intro: "python/errors" },
  { name: "except", re: /^\s*except\b/m, intro: "python/errors" },
  { name: "isinstance/super", re: /\b(isinstance|super)\(/, intro: "python/oop-basics" },
  { name: "dataclass", re: /@dataclass/, intro: "python/oop-basics" },
  { name: "class", re: /^\s*class\s+\w+/m, intro: "python/oop-basics" },
  { name: "NumPy", re: /\bnp\.(array|arange|mean|zeros|ones|linspace)\(/, intro: "python/numpy-arrays" },
  { name: "NumPy: форма та підсумки", re: /\.(reshape|flatten|tolist)\(|\bnp\.unique\(|\baxis=/, intro: "python/numpy-arrays" },
  { name: "np.where/select", re: /\bnp\.(where|select|clip)\(|\bkeepdims=/, intro: "python/numpy-vectorization" },
  { name: "NumPy: сортування та маски", re: /\bnp\.(sort|argsort|nonzero|percentile|argmax|argmin)\(|\)\s*[&|]\s*\(/, intro: "python/numpy-masks-random" },
  { name: "np.random", re: /\bnp\.random\.|default_rng\(/, intro: "python/numpy-masks-random" },
  // Pandas (нова структура з 17 уроків)
  { name: "shape/dtypes", re: /\.select_dtypes\(/, intro: "pandas/series-dataframe", pandas: true },
  { name: "DataFrame", re: /\bpd\.(DataFrame|Series)\(/, intro: "pandas/series-dataframe", pandas: true },
  { name: "value_counts/describe", re: /\.(value_counts|describe|nunique)\(/, intro: "pandas/first-look", pandas: true },
  { name: "isna/notna", re: /\.(isna|notna)\(/, intro: "pandas/first-look", pandas: true },
  { name: "reset_index/rename_axis", re: /\.(reset_index|rename_axis)\(/, intro: "pandas/first-look", pandas: true },
  { name: "duplicated/drop", re: /\.(duplicated|drop)\(/, intro: "pandas/first-look", pandas: true },
  { name: "sort_values", re: /\.sort_values\(/, intro: "pandas/first-look", pandas: true },
  { name: "loc/iloc", re: /\.(loc|iloc)\[/, intro: "pandas/selecting-filtering", pandas: true },
  { name: "nlargest/sort_index", re: /\.(nlargest|nsmallest|sort_index)\(/, intro: "pandas/selecting-filtering", pandas: true },
  { name: "set_index", re: /\.set_index\(/, intro: "pandas/selecting-filtering", pandas: true },
  { name: "query/isin/between", re: /\.(query|isin|between)\(/, intro: "pandas/selecting-filtering", pandas: true },
  { name: ".str.contains", re: /\.str\.(contains|startswith|endswith)\(/, intro: "pandas/selecting-filtering", pandas: true },
  { name: "groupby", re: /\.groupby\(/, intro: "pandas/groupby-agg", pandas: true },
  { name: "groupby за обчислюваним ключем", re: /\.groupby\((?!\s*""|\s*\[)/, intro: "pandas/groupby-agg", pandas: true },
  { name: "idxmax/idxmin", re: /\.(idxmax|idxmin)\(/, intro: "pandas/groupby-agg", pandas: true },
  { name: "groupby за кількома ключами", re: /\.groupby\(\s*\[/, intro: "pandas/groupby-agg", pandas: true },
  { name: "іменована агрегація", re: /\.agg\(\s*\w+\s*=/, intro: "pandas/groupby-agg", pandas: true },
  { name: "rename", re: /\.rename\(/, intro: "pandas/groupby-agg", pandas: true },
  { name: "assign", re: /\.assign\(/, intro: "pandas/features-pipelines", pandas: true },
  { name: "pipe", re: /\.pipe\(/, intro: "pandas/features-pipelines", pandas: true },
  { name: "cut/qcut", re: /\bpd\.(cut|qcut)\(/, intro: "pandas/features-pipelines", pandas: true },
  { name: ".map", re: /\.map\(/, intro: "pandas/features-pipelines", pandas: true },
  { name: "apply", re: /\.apply\(/, intro: "pandas/features-pipelines", pandas: true },
  { name: "merge", re: /\.merge\(|\bpd\.merge\(/, intro: "pandas/merge", pandas: true },
  { name: "concat/join", re: /\bpd\.concat\(|\.join\(\s*\w+\s*,\s*(how|on|lsuffix|rsuffix)\s*=/, intro: "pandas/concat-asof", pandas: true },
  { name: "merge_asof", re: /\bpd\.merge_asof\(/, intro: "pandas/concat-asof", pandas: true },
  { name: "fillna/dropna", re: /\.(fillna|dropna|ffill|bfill)\(/, intro: "pandas/missing-values", pandas: true },
  { name: "quantile/clip", re: /\.(quantile|clip)\(/, intro: "pandas/missing-values", pandas: true },
  { name: "where", re: /(?<!np)\.where\(/, intro: "pandas/missing-values", pandas: true },
  { name: "drop_duplicates/to_numeric", re: /\.drop_duplicates\(|\bpd\.to_numeric\(/, intro: "pandas/duplicates-types", pandas: true },
  { name: "astype/replace", re: /\.(astype|replace)\(/, intro: "pandas/duplicates-types", pandas: true },
  { name: ".str.replace", re: /\.str\.replace\(/, intro: "pandas/duplicates-types", pandas: true },
  { name: ".str", re: /\.str\.(?!contains\(|startswith\(|endswith\(|replace\()\w+/, intro: "pandas/strings-json", pandas: true },
  { name: "explode/json_normalize", re: /\.explode\(|\bpd\.json_normalize\(/, intro: "pandas/strings-json", pandas: true },
  { name: ".dt", re: /\.dt\.\w+/, intro: "pandas/datetime", pandas: true },
  { name: "to_datetime/Timedelta", re: /\bpd\.(to_datetime|Timedelta|to_timedelta|isna|notna|Period|date_range)\(/, intro: "pandas/datetime", pandas: true },
  { name: "resample/shift", re: /\.(resample|shift|pct_change|diff|reindex|asfreq)\(/, intro: "pandas/datetime", pandas: true },
  { name: "pd.Grouper", re: /\bpd\.Grouper\(/, intro: "pandas/datetime", pandas: true },
  { name: "transform", re: /\.transform\(/, intro: "pandas/window-groups", pandas: true },
  { name: "rank/cum*", re: /\.(rank|cumsum|cumcount|cummax|cummin)\(/, intro: "pandas/window-groups", pandas: true },
  { name: "rolling", re: /\.(rolling|expanding|ewm)\(/, intro: "pandas/rolling", pandas: true },
  { name: "pivot/melt", re: /\.(pivot_table|pivot|melt)\(|\bpd\.melt\(/, intro: "pandas/pivot-melt", pandas: true },
  { name: "stack/crosstab", re: /\.(stack|unstack)\(|\bpd\.crosstab\(/, intro: "pandas/pivot-melt", pandas: true },
  { name: "corr", re: /\.corr\(/, intro: "pandas/plotting", pandas: true },
  { name: "read_csv", re: /\bpd\.read_(csv|excel|json|parquet|sql)\(/, intro: "pandas/io-performance", pandas: true },
  { name: "memory_usage", re: /\.memory_usage\(/, intro: "pandas/io-performance", pandas: true },
  // Статистика (нова структура з 14 уроків)
  { name: "stats.norm", re: /\bstats\.(norm|binom|poisson|expon)\./, intro: "statistics/distributions" },
  { name: "skew/lognorm", re: /\.skew\(|\bstats\.(lognorm|skew)\b/, intro: "statistics/distributions" },
  { name: "sample", re: /(?<!random)\.sample\(/, intro: "statistics/sampling", pandas: true },
  { name: "sem/ceil", re: /\.sem\(|\bnp\.ceil\(/, intro: "statistics/clt-standard-error" },
  { name: "t-інтервал", re: /\bstats\.(t\.|binomtest)/, intro: "statistics/confidence-intervals" },
  { name: "тести", re: /\bstats\.(chi2_contingency|ttest_ind|mannwhitneyu|fisher_exact)\(/, intro: "statistics/tests" },
  { name: "перестановки", re: /\.permutation\(/, intro: "statistics/tests" },
  { name: "chisquare", re: /\bstats\.chisquare\(/, intro: "statistics/ab-analysis" },
  { name: "кореляція", re: /\bstats\.(pearsonr|spearmanr)\(/, intro: "statistics/correlation-regression" },
  { name: "регресія", re: /\bstats\.linregress\(/, intro: "statistics/correlation-regression" },
  { name: "графіки", re: /\.plot\(|\.plot\.\w+\(|\bplt\./, intro: "pandas/plotting", pandas: true },
];

/**
 * Уроки, де випередження оголошено в тексті уроку повністю (урок понад обов’язковий мінімум,
 * показує зв’язок з майбутніми темами). Перелічені конструкції там не вважаються порушенням.
 */
export const ALLOW: Record<string, string[]> = {
  // ООП пояснюється на об’єктах Pandas, які учень побачить у модулі 3.
  "python/oop-basics": ["DataFrame", ".str", "value_counts/describe", "NumPy: форма та підсумки"],
  // Інтеграції збирають відповідь API і вивантаження з бази в DataFrame; урок позначено «повернутися після 3.1–3.2».
  "python/api-requests-json": ["DataFrame", "groupby", "read_csv"],
  "python/python-postgres": ["DataFrame", "read_csv", "groupby"],
};

export interface PyHit {
  feature: string;
  intro: string;
  line: string;
}

/** Прибирає рядки, що збігаються зі стартовим кодом: готову підготовку учень лише читає. */
export function withoutStarter(solution: string, starter: string): string {
  const given = new Set(starter.split("\n").map((l) => l.trim()).filter(Boolean));
  return solution
    .split("\n")
    .filter((l) => !given.has(l.trim()))
    .join("\n");
}

/** Конструкції в коді; вміст рядків і коментарі не перевіряються. */
export function detectPy(code: string): PyHit[] {
  const hits: PyHit[] = [];
  const lines = code.split("\n");
  // Методи Pandas перевіряємо лише там, де є Pandas: таблиця ShopFlow, pd або df.
  const usesPandas = /\bpd\.|import pandas|\b(df|users|orders|products|order_items|events|subscriptions|marketing_spend|ab_test_results|employees)\b/.test(code);
  lines.forEach((raw) => {
    const line = raw.replace(/#.*$/, "").replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, '""');
    for (const f of PY_FEATURES) if ((!f.pandas || usesPandas) && f.re.test(line)) hits.push({ feature: f.name, intro: f.intro, line: raw.trim() });
  });
  // Багаторядкові конструкції (генератор списку на кількох рядках) ловимо за кодом цілком.
  return hits;
}

/** Код у зворотних лапках усередині тексту (квізи, умови): `df.groupby(...)`. */
export function detectPyInline(text: string): PyHit[] {
  return [...text.matchAll(/`([^`\n]+)`/g)].flatMap((m) => detectPy(m[1]));
}

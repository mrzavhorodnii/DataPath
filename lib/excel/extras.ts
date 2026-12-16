"use client";

/**
 * Функції Excel, яких немає в HyperFormula 3.x: реалізовано окремими плагінами.
 * Тут же — «назви російською» (див. CUSTOM_FUNCTIONS у formula.ts) і функції, які зручніше розгортати текстом (rewrite.ts).
 */
import { ArraySize as ArraySizeClass, CellError, ErrorType, FunctionArgumentType, FunctionPlugin, HyperFormula, SimpleRangeValue } from "hyperformula";
import { CUSTOM_FUNCTIONS } from "./formula";

// Внутрішні типи HyperFormula назовні не експортуються.
type RunFunctionParams = Parameters<FunctionPlugin["runFunction"]>;
type FunctionAst = { args: RunFunctionParams[0] };
type State = RunFunctionParams[1];
type Result = ReturnType<FunctionPlugin["runFunction"]>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type V = any;
type Grid = V[][];

const NA = () => new CellError(ErrorType.NA);
const VALUE = () => new CellError(ErrorType.VALUE);
const NUM = () => new CellError(ErrorType.NUM);
const DIV0 = () => new CellError(ErrorType.DIV_BY_ZERO);

/** Значення клітинки без обгорток «число з форматом»; порожня клітинка → null. */
function raw(v: V): V {
  if (v === undefined || v === null || typeof v === "symbol") return null;
  if (v instanceof CellError) return v;
  if (typeof v === "object" && "val" in v) return v.val;
  return v;
}
const isErr = (v: V): v is CellError => v instanceof CellError;
const gridOf = (v: V): Grid => (v instanceof SimpleRangeValue ? v.data.map((row: V[]) => row.map(raw)) : [[raw(v)]]);
const flat = (g: Grid) => g.flat();
const nums = (g: Grid) => flat(g).filter((v): v is number => typeof v === "number");
const firstError = (g: Grid): CellError | undefined => flat(g).find(isErr) as CellError | undefined;
const asText = (v: V) => (v === null ? "" : typeof v === "boolean" ? (v ? "TRUE" : "FALSE") : String(v));

const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
const median = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const variance = (a: number[], sample: boolean) => {
  const m = mean(a);
  return a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - (sample ? 1 : 0));
};
/** Перцентиль з лінійною інтерполяцією (як PERCENTILE.INC). */
const percentile = (a: number[], p: number) => {
  const s = [...a].sort((x, y) => x - y);
  const pos = p * (s.length - 1);
  const lo = Math.floor(pos);
  return lo + 1 < s.length ? s[lo] + (pos - lo) * (s[lo + 1] - s[lo]) : s[lo];
};

/** Порівняння значень як в Excel: числа < текст < логічні; текст без урахування регістру. */
function compareValues(a: V, b: V): number {
  const rank = (v: V) => (typeof v === "number" ? 0 : typeof v === "string" ? 1 : 2);
  if (rank(a) !== rank(b)) return rank(a) - rank(b);
  if (typeof a === "string") return a.toLowerCase() < (b as string).toLowerCase() ? -1 : a.toLowerCase() > (b as string).toLowerCase() ? 1 : 0;
  return a < b ? -1 : a > b ? 1 : 0;
}
const sameValue = (a: V, b: V) => a !== null && b !== null && compareValues(a, b) === 0;

function wildcardRegExp(pattern: string): RegExp {
  const src = pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/~\*/g, "\u0001").replace(/~\?/g, "\u0002").replace(/\*/g, ".*").replace(/\?/g, ".").replace(/\u0001/g, "\\*").replace(/\u0002/g, "\\?");
  return new RegExp(`^${src}$`, "i");
}

/** Застосовує статистичну функцію за її англійською назвою (для AGGREGATE і GROUPBY/PIVOTBY). */
function applyNamed(name: string, values: V[]): V {
  const n = values.filter((v): v is number => typeof v === "number");
  switch (name.toUpperCase()) {
    case "SUM":
      return n.reduce((s, x) => s + x, 0);
    case "AVERAGE":
      return n.length ? mean(n) : DIV0();
    case "COUNT":
      return n.length;
    case "COUNTA":
      return values.filter((v) => v !== null && v !== "").length;
    case "MIN":
      return n.length ? Math.min(...n) : 0;
    case "MAX":
      return n.length ? Math.max(...n) : 0;
    case "MEDIAN":
      return n.length ? median(n) : NUM();
    case "PRODUCT":
      return n.reduce((s, x) => s * x, 1);
    default:
      return NA();
  }
}

class ExcelExtrasPlugin extends FunctionPlugin {
  static implementedFunctions = {
    CONCAT: { method: "concat", parameters: [{ argumentType: FunctionArgumentType.ANY }], repeatLastArgs: 1, expandRanges: true },
    FILTER: {
      method: "filter",
      sizeOfResultArrayMethod: "filterSize",
      enableArrayArithmeticForArguments: true,
      parameters: [
        { argumentType: FunctionArgumentType.RANGE },
        { argumentType: FunctionArgumentType.RANGE },
        { argumentType: FunctionArgumentType.ANY, optionalArg: true },
      ],
      repeatLastArgs: 1,
    },
    SORT: {
      method: "sort",
      sizeOfResultArrayMethod: "sortSize",
      enableArrayArithmeticForArguments: true,
      parameters: [
        { argumentType: FunctionArgumentType.RANGE },
        { argumentType: FunctionArgumentType.ANY, optionalArg: true },
        { argumentType: FunctionArgumentType.ANY, optionalArg: true },
      ],
      repeatLastArgs: 2,
    },
    SPLIT: {
      method: "split",
      sizeOfResultArrayMethod: "splitSize",
      parameters: [
        { argumentType: FunctionArgumentType.STRING },
        { argumentType: FunctionArgumentType.STRING },
        { argumentType: FunctionArgumentType.BOOLEAN, defaultValue: true },
        { argumentType: FunctionArgumentType.BOOLEAN, defaultValue: true },
      ],
    },
    INT: { method: "int", parameters: [{ argumentType: FunctionArgumentType.NUMBER }] },
    AGGREGATE: {
      method: "aggregate",
      parameters: [{ argumentType: FunctionArgumentType.NUMBER }, { argumentType: FunctionArgumentType.NUMBER }, { argumentType: FunctionArgumentType.ANY }, { argumentType: FunctionArgumentType.ANY, optionalArg: true }],
    },
    XMATCH: {
      method: "xmatch",
      parameters: [
        { argumentType: FunctionArgumentType.SCALAR },
        { argumentType: FunctionArgumentType.RANGE },
        { argumentType: FunctionArgumentType.NUMBER, defaultValue: 0 },
        { argumentType: FunctionArgumentType.NUMBER, defaultValue: 1 },
      ],
    },
    TEXTBEFORE: {
      method: "textbefore",
      parameters: [
        { argumentType: FunctionArgumentType.STRING },
        { argumentType: FunctionArgumentType.STRING },
        { argumentType: FunctionArgumentType.NUMBER, defaultValue: 1 },
        { argumentType: FunctionArgumentType.NUMBER, defaultValue: 0 },
        { argumentType: FunctionArgumentType.NUMBER, defaultValue: 0 },
        { argumentType: FunctionArgumentType.SCALAR, optionalArg: true },
      ],
    },
    TEXTAFTER: {
      method: "textafter",
      parameters: [
        { argumentType: FunctionArgumentType.STRING },
        { argumentType: FunctionArgumentType.STRING },
        { argumentType: FunctionArgumentType.NUMBER, defaultValue: 1 },
        { argumentType: FunctionArgumentType.NUMBER, defaultValue: 0 },
        { argumentType: FunctionArgumentType.NUMBER, defaultValue: 0 },
        { argumentType: FunctionArgumentType.SCALAR, optionalArg: true },
      ],
    },
    TEXTSPLIT: {
      method: "textsplit",
      sizeOfResultArrayMethod: "textsplitSize",
      parameters: [
        { argumentType: FunctionArgumentType.STRING },
        { argumentType: FunctionArgumentType.STRING, optionalArg: true },
        { argumentType: FunctionArgumentType.STRING, optionalArg: true },
        { argumentType: FunctionArgumentType.BOOLEAN, defaultValue: false },
        { argumentType: FunctionArgumentType.NUMBER, defaultValue: 0 },
        { argumentType: FunctionArgumentType.SCALAR, optionalArg: true },
      ],
    },
    SORTBY: {
      method: "sortby",
      sizeOfResultArrayMethod: "sortbySize",
      enableArrayArithmeticForArguments: true,
      parameters: [{ argumentType: FunctionArgumentType.RANGE }, { argumentType: FunctionArgumentType.RANGE }, { argumentType: FunctionArgumentType.NUMBER, defaultValue: 1 }],
      repeatLastArgs: 2,
    },
    VSTACK: { method: "vstack", sizeOfResultArrayMethod: "vstackSize", parameters: [{ argumentType: FunctionArgumentType.ANY }], repeatLastArgs: 1 },
    HSTACK: { method: "hstack", sizeOfResultArrayMethod: "hstackSize", parameters: [{ argumentType: FunctionArgumentType.ANY }], repeatLastArgs: 1 },
    CHOOSECOLS: {
      method: "choosecols",
      sizeOfResultArrayMethod: "choosecolsSize",
      parameters: [{ argumentType: FunctionArgumentType.RANGE }, { argumentType: FunctionArgumentType.NUMBER }],
      repeatLastArgs: 1,
    },
    INDIRECT: { method: "indirect", isVolatile: true, parameters: [{ argumentType: FunctionArgumentType.STRING }] },
    XOFFSET: {
      method: "xoffset",
      isVolatile: true,
      parameters: [
        { argumentType: FunctionArgumentType.RANGE },
        { argumentType: FunctionArgumentType.NUMBER },
        { argumentType: FunctionArgumentType.NUMBER },
        { argumentType: FunctionArgumentType.NUMBER, optionalArg: true },
        { argumentType: FunctionArgumentType.NUMBER, optionalArg: true },
      ],
    },
    MODE: { method: "mode", parameters: [{ argumentType: FunctionArgumentType.ANY }], repeatLastArgs: 1, expandRanges: true },
    "MODE.SNGL": { method: "mode", parameters: [{ argumentType: FunctionArgumentType.ANY }], repeatLastArgs: 1, expandRanges: true },
    RANK: {
      method: "rank",
      parameters: [{ argumentType: FunctionArgumentType.NUMBER }, { argumentType: FunctionArgumentType.RANGE }, { argumentType: FunctionArgumentType.NUMBER, defaultValue: 0 }],
    },
    "RANK.EQ": {
      method: "rank",
      parameters: [{ argumentType: FunctionArgumentType.NUMBER }, { argumentType: FunctionArgumentType.RANGE }, { argumentType: FunctionArgumentType.NUMBER, defaultValue: 0 }],
    },
    FORECAST: {
      method: "forecast",
      parameters: [{ argumentType: FunctionArgumentType.NUMBER }, { argumentType: FunctionArgumentType.RANGE }, { argumentType: FunctionArgumentType.RANGE }],
    },
    "FORECAST.LINEAR": {
      method: "forecast",
      parameters: [{ argumentType: FunctionArgumentType.NUMBER }, { argumentType: FunctionArgumentType.RANGE }, { argumentType: FunctionArgumentType.RANGE }],
    },
    TREND: {
      method: "trend",
      sizeOfResultArrayMethod: "trendSize",
      enableArrayArithmeticForArguments: true,
      parameters: [{ argumentType: FunctionArgumentType.RANGE }, { argumentType: FunctionArgumentType.RANGE, optionalArg: true }, { argumentType: FunctionArgumentType.RANGE, optionalArg: true }],
    },
    GROUPBY: {
      method: "groupby",
      sizeOfResultArrayMethod: "groupbySize",
      enableArrayArithmeticForArguments: true,
      parameters: [
        { argumentType: FunctionArgumentType.RANGE },
        { argumentType: FunctionArgumentType.RANGE },
        { argumentType: FunctionArgumentType.STRING },
        { argumentType: FunctionArgumentType.NUMBER, optionalArg: true },
        { argumentType: FunctionArgumentType.NUMBER, defaultValue: 1 },
        { argumentType: FunctionArgumentType.NUMBER, defaultValue: 1 },
      ],
    },
    PIVOTBY: {
      method: "pivotby",
      sizeOfResultArrayMethod: "pivotbySize",
      enableArrayArithmeticForArguments: true,
      parameters: [
        { argumentType: FunctionArgumentType.RANGE },
        { argumentType: FunctionArgumentType.RANGE },
        { argumentType: FunctionArgumentType.RANGE },
        { argumentType: FunctionArgumentType.STRING },
        { argumentType: FunctionArgumentType.NUMBER, optionalArg: true },
        { argumentType: FunctionArgumentType.NUMBER, defaultValue: 1 },
        { argumentType: FunctionArgumentType.NUMBER, defaultValue: 1 },
      ],
    },
  };

  private run(ast: FunctionAst, state: State, name: string, fn: (...args: V[]) => V): Result {
    return this.runFunction(ast.args, state, this.metadata(name), fn);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private sizeOf(arg: any, state: State): { width: number; height: number } {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const s = (this as any).arraySizeForAst(arg, state);
    return { width: s?.width ?? 1, height: s?.height ?? 1 };
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private arraySize(width: number, height: number): any {
    const ArraySize = ArraySizeClass;
    return new ArraySize(Math.max(1, width), Math.max(1, height));
  }

  concat(ast: FunctionAst, state: State): Result {
    return this.run(ast, state, "CONCAT", (...args: V[]) => args.map((a) => asText(raw(a))).join(""));
  }

  /** ФИЛЬТР: підтримує і Excel (FILTER(array, include, [ifEmpty])), і Google Sheets (FILTER(range, cond1, cond2, …)). */
  filter(ast: FunctionAst, state: State): Result {
    return this.run(ast, state, "FILTER", (array: V, include: V, ...rest: V[]) => {
      const data = gridOf(array);
      const firstInc = gridOf(include);
      const err = firstError(firstInc);
      if (err) return err;
      const byRows = firstInc[0].length === 1 && firstInc.length === data.length;
      const byCols = !byRows && firstInc.length === 1 && firstInc[0].length === data[0].length;
      if (!byRows && !byCols) return VALUE();
      const yes = (v: V) => v === true || (typeof v === "number" && v !== 0);
      const masks: Grid[] = [firstInc];
      let ifEmpty: V = undefined;
      for (let k = 0; k < rest.length; k++) {
        const arg = rest[k];
        if (arg === undefined) continue;
        if (arg instanceof SimpleRangeValue) {
          const g = gridOf(arg);
          const matchesShape = byRows ? g[0].length === 1 && g.length === data.length : g.length === 1 && g[0].length === data[0].length;
          if (matchesShape) {
            const mErr = firstError(g);
            if (mErr) return mErr;
            masks.push(g);
            continue;
          }
        }
        if (k === rest.length - 1) ifEmpty = arg;
        else return VALUE();
      }
      let result: Grid;
      if (byRows) result = data.filter((_, i) => masks.every((m) => yes(m[i][0])));
      else result = data.map((row) => row.filter((_, j) => masks.every((m) => yes(m[0][j]))));
      if (!result.length || !result[0].length) return ifEmpty === undefined ? NA() : raw(ifEmpty instanceof SimpleRangeValue ? gridOf(ifEmpty)[0][0] : ifEmpty);
      return SimpleRangeValue.onlyValues(result);
    });
  }
  filterSize(ast: { args: V[] }, state: State) {
    const s = this.sizeOf(ast.args[0], state);
    return this.arraySize(s.width, s.height);
  }

  /** SORT: розуміє порядок Excel (1 / -1) і Google Sheets (TRUE / FALSE, а також пари стовпець + напрям). */
  sort(ast: FunctionAst, state: State): Result {
    return this.run(ast, state, "SORT", (array: V, ...rest: V[]) => {
      const data = gridOf(array);
      const keys: { values: V[]; desc: boolean }[] = [];
      if (rest.length === 0 || (rest.length === 1 && rest[0] === undefined)) {
        keys.push({ values: data.map((r) => r[0]), desc: false });
      } else {
        for (let i = 0; i < rest.length; i += 2) {
          const colArg = rest[i];
          if (colArg === undefined) continue;
          const ordArg = rest[i + 1];
          const ord = ordArg === undefined ? true : raw(ordArg);
          const desc = ord === false || (typeof ord === "number" && ord < 0);
          if (colArg instanceof SimpleRangeValue) {
            const vals = flat(gridOf(colArg));
            if (vals.length !== data.length) return VALUE();
            keys.push({ values: vals, desc });
          } else {
            const colNum = Number(raw(colArg));
            if (!Number.isInteger(colNum) || colNum < 1 || colNum > data[0].length) return VALUE();
            keys.push({ values: data.map((r) => r[colNum - 1]), desc });
          }
        }
      }
      if (!keys.length) keys.push({ values: data.map((r) => r[0]), desc: false });
      const idx = data.map((_, i) => i);
      const isBlank = (v: V) => v === null || v === "";
      idx.sort((a, b) => {
        for (const k of keys) {
          const va = k.values[a];
          const vb = k.values[b];
          if (isBlank(va) && isBlank(vb)) continue;
          if (isBlank(va)) return 1;
          if (isBlank(vb)) return -1;
          const c = compareValues(va, vb) * (k.desc ? -1 : 1);
          if (c) return c;
        }
        return a - b;
      });
      return SimpleRangeValue.onlyValues(idx.map((i) => data[i]));
    });
  }
  sortSize(ast: { args: V[] }, state: State) {
    const s = this.sizeOf(ast.args[0], state);
    return this.arraySize(s.width, s.height);
  }

  /** SPLIT як у Google Sheets: SPLIT(text, delimiter, [split_by_each = TRUE], [remove_empty_text = TRUE]). */
  split(ast: FunctionAst, state: State): Result {
    return this.run(ast, state, "SPLIT", (text: string, delimiter: string, splitByEach: boolean, removeEmpty: boolean) => {
      if (delimiter === "") return VALUE();
      const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\-]/g, "\\$&");
      const parts = splitByEach
        ? text.split(new RegExp(`[${[...delimiter].map(esc).join("")}]`))
        : text.split(delimiter);
      const out = removeEmpty ? parts.filter((p) => p !== "") : parts;
      if (!out.length) return VALUE();
      return SimpleRangeValue.onlyValues([out]);
    });
  }
  splitSize() {
    return this.arraySize(10, 1);
  }

  /** В Excel ЦЕЛОЕ округлює вниз (ЦЕЛОЕ(−5,5) = −6); вбудована INT із HyperFormula відкидає дробову частину. */
  int(ast: FunctionAst, state: State): Result {
    return this.run(ast, state, "INT", (x: number) => Math.floor(x));
  }

  aggregate(ast: FunctionAst, state: State): Result {
    return this.run(ast, state, "AGGREGATE", (func: number, options: number, ref: V, k: V) => {
      const g = gridOf(ref);
      const skipErrors = [2, 3, 6, 7].includes(options);
      if (!skipErrors) {
        const err = firstError(g);
        if (err) return err;
      }
      const values = flat(g).filter((v) => !isErr(v));
      const n = values.filter((v): v is number => typeof v === "number");
      const kk = k === undefined ? undefined : Number(raw(k instanceof SimpleRangeValue ? gridOf(k)[0][0] : k));
      switch (func) {
        case 1: return n.length ? mean(n) : DIV0();
        case 2: return n.length;
        case 3: return values.filter((v) => v !== null && v !== "").length;
        case 4: return n.length ? Math.max(...n) : 0;
        case 5: return n.length ? Math.min(...n) : 0;
        case 6: return n.reduce((s, x) => s * x, 1);
        case 7: return n.length > 1 ? Math.sqrt(variance(n, true)) : DIV0();
        case 8: return n.length ? Math.sqrt(variance(n, false)) : DIV0();
        case 9: return n.reduce((s, x) => s + x, 0);
        case 10: return n.length > 1 ? variance(n, true) : DIV0();
        case 11: return n.length ? variance(n, false) : DIV0();
        case 12: return n.length ? median(n) : NUM();
        case 14: return kk && kk >= 1 && kk <= n.length ? [...n].sort((a, b) => b - a)[kk - 1] : NUM();
        case 15: return kk && kk >= 1 && kk <= n.length ? [...n].sort((a, b) => a - b)[kk - 1] : NUM();
        case 16: return kk !== undefined && kk >= 0 && kk <= 1 && n.length ? percentile(n, kk) : NUM();
        case 17: return kk !== undefined && Number.isInteger(kk) && kk >= 0 && kk <= 4 && n.length ? percentile(n, kk / 4) : NUM();
        default: return VALUE();
      }
    });
  }

  xmatch(ast: FunctionAst, state: State): Result {
    return this.run(ast, state, "XMATCH", (lookup: V, range: V, matchMode: number, searchMode: number) => {
      const items = flat(gridOf(range));
      const needle = raw(lookup);
      const order = searchMode < 0 ? [...items.keys()].reverse() : [...items.keys()];
      if (matchMode === 2 && typeof needle === "string") {
        const re = wildcardRegExp(needle);
        const hit = order.find((i) => typeof items[i] === "string" && re.test(items[i]));
        return hit === undefined ? NA() : hit + 1;
      }
      const exact = order.find((i) => sameValue(items[i], needle));
      if (exact !== undefined) return exact + 1;
      if (matchMode === -1 || matchMode === 1) {
        // найближче менше (−1) або більше (1) значення того самого типу
        let best = -1;
        items.forEach((v, i) => {
          if (v === null || typeof v !== typeof needle) return;
          const c = compareValues(v, needle);
          if (matchMode === -1 && c < 0 && (best < 0 || compareValues(v, items[best]) > 0)) best = i;
          if (matchMode === 1 && c > 0 && (best < 0 || compareValues(v, items[best]) < 0)) best = i;
        });
        return best < 0 ? NA() : best + 1;
      }
      return NA();
    });
  }

  private textSlice(ast: FunctionAst, state: State, name: "TEXTBEFORE" | "TEXTAFTER"): Result {
    return this.run(ast, state, name, (text: string, delim: string, instance: number, matchMode: number, matchEnd: number, ifNotFound: V) => {
      const fail = ifNotFound === undefined ? NA() : raw(ifNotFound);
      if (instance === 0) return VALUE();
      const hay = matchMode === 1 ? text.toLowerCase() : text;
      const needle = matchMode === 1 ? delim.toLowerCase() : delim;
      if (needle === "") return name === "TEXTBEFORE" ? "" : text;
      const positions: number[] = [];
      for (let i = hay.indexOf(needle); i !== -1; i = hay.indexOf(needle, i + needle.length)) positions.push(i);
      let pos: number | undefined = instance > 0 ? positions[instance - 1] : positions[positions.length + instance];
      let end = false;
      if (pos === undefined) {
        // match_end: вважати кінець тексту роздільником
        const count = positions.length + 1;
        if (matchEnd && (instance === count || (instance < 0 && -instance === count))) {
          end = true;
          pos = instance > 0 ? text.length : 0;
        } else return fail;
      }
      if (name === "TEXTBEFORE") return end && instance < 0 ? "" : text.slice(0, pos);
      return end && instance > 0 ? "" : text.slice(pos + (end ? 0 : delim.length));
    });
  }
  textbefore(ast: FunctionAst, state: State): Result {
    return this.textSlice(ast, state, "TEXTBEFORE");
  }
  textafter(ast: FunctionAst, state: State): Result {
    return this.textSlice(ast, state, "TEXTAFTER");
  }

  textsplit(ast: FunctionAst, state: State): Result {
    return this.run(ast, state, "TEXTSPLIT", (text: string, colDelim: string | undefined, rowDelim: string | undefined, ignoreEmpty: boolean, matchMode: number, pad: V) => {
      const flags = matchMode === 1 ? "gi" : "g";
      const split = (s: string, d: string | undefined) => (d ? s.split(new RegExp(d.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), flags)) : [s]);
      let rows = split(text, rowDelim);
      if (ignoreEmpty) rows = rows.filter((r) => r !== "");
      const table = rows.map((r) => {
        const cols = split(r, colDelim);
        return ignoreEmpty ? cols.filter((c) => c !== "") : cols;
      });
      const width = Math.max(...table.map((r) => r.length));
      const padValue = pad === undefined ? NA() : raw(pad);
      return SimpleRangeValue.onlyValues(table.map((r) => [...r, ...Array(width - r.length).fill(padValue)]));
    });
  }
  textsplitSize(ast: { args: V[] }) {
    return this.arraySize(10, ast.args.length >= 3 ? 10 : 1);
  }

  sortby(ast: FunctionAst, state: State): Result {
    return this.run(ast, state, "SORTBY", (array: V, ...rest: V[]) => {
      const data = gridOf(array);
      const keys: { values: V[]; order: number }[] = [];
      for (let i = 0; i < rest.length; i += 2) keys.push({ values: flat(gridOf(rest[i])), order: Number(rest[i + 1] ?? 1) });
      if (keys.some((k) => k.values.length !== data.length)) return VALUE();
      const idx = data.map((_, i) => i);
      idx.sort((a, b) => {
        for (const k of keys) {
          const c = compareValues(k.values[a] ?? "", k.values[b] ?? "") * (k.order < 0 ? -1 : 1);
          if (c) return c;
        }
        return a - b;
      });
      return SimpleRangeValue.onlyValues(idx.map((i) => data[i]));
    });
  }
  sortbySize(ast: { args: V[] }, state: State) {
    const s = this.sizeOf(ast.args[0], state);
    return this.arraySize(s.width, s.height);
  }

  private stack(ast: FunctionAst, state: State, name: "VSTACK" | "HSTACK"): Result {
    return this.run(ast, state, name, (...args: V[]) => {
      const parts = args.map(gridOf);
      if (name === "VSTACK") {
        const width = Math.max(...parts.map((p) => p[0].length));
        return SimpleRangeValue.onlyValues(parts.flatMap((p) => p.map((r) => [...r.map((v) => (v === null ? 0 : v)), ...Array(width - r.length).fill(NA())])));
      }
      const height = Math.max(...parts.map((p) => p.length));
      const rows: Grid = Array.from({ length: height }, () => []);
      for (const p of parts) for (let r = 0; r < height; r++) rows[r].push(...(p[r] ?? Array(p[0].length).fill(NA())).map((v: V) => (v === null && p[r] ? 0 : v)));
      return SimpleRangeValue.onlyValues(rows);
    });
  }
  vstack(ast: FunctionAst, state: State): Result {
    return this.stack(ast, state, "VSTACK");
  }
  hstack(ast: FunctionAst, state: State): Result {
    return this.stack(ast, state, "HSTACK");
  }
  vstackSize(ast: { args: V[] }, state: State) {
    const sizes = ast.args.map((a) => this.sizeOf(a, state));
    return this.arraySize(Math.max(...sizes.map((s) => s.width)), sizes.reduce((s, x) => s + x.height, 0));
  }
  hstackSize(ast: { args: V[] }, state: State) {
    const sizes = ast.args.map((a) => this.sizeOf(a, state));
    return this.arraySize(sizes.reduce((s, x) => s + x.width, 0), Math.max(...sizes.map((s) => s.height)));
  }

  choosecols(ast: FunctionAst, state: State): Result {
    return this.run(ast, state, "CHOOSECOLS", (array: V, ...cols: number[]) => {
      const data = gridOf(array);
      const width = data[0].length;
      const pick = cols.map((c) => (c < 0 ? width + c : c - 1));
      if (pick.some((c) => c < 0 || c >= width)) return VALUE();
      return SimpleRangeValue.onlyValues(data.map((row) => pick.map((c) => row[c])));
    });
  }
  choosecolsSize(ast: { args: V[] }, state: State) {
    return this.arraySize(ast.args.length - 1, this.sizeOf(ast.args[0], state).height);
  }

  /** Читає прямокутник клітинок безпосередньо з аркуша (значення вже порахованих клітинок). */
  private readBlock(col: number, row: number, width: number, height: number): V {
    const data: Grid = [];
    for (let r = 0; r < height; r++) {
      const line: V[] = [];
      for (let c = 0; c < width; c++) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const v = (this as any).dependencyGraph.getScalarValue({ sheet: 0, col: col + c, row: row + r });
        line.push(v === undefined ? null : v);
      }
      data.push(line);
    }
    return width === 1 && height === 1 ? data[0][0] : SimpleRangeValue.onlyValues(data);
  }

  indirect(ast: FunctionAst, state: State): Result {
    return this.run(ast, state, "INDIRECT", (text: string) => {
      const m = text.trim().replace(/\$/g, "").match(/^(?:(?:'[^']+'|[A-Za-z0-9_]+)!)?([A-Za-z]{1,3})(\d+)(?::([A-Za-z]{1,3})(\d+))?$/);
      if (!m) return new CellError(ErrorType.REF);
      const colIndex = (name: string) => name.toUpperCase().split("").reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
      const c1 = colIndex(m[1]);
      const r1 = Number(m[2]) - 1;
      const c2 = m[3] ? colIndex(m[3]) : c1;
      const r2 = m[4] ? Number(m[4]) - 1 : r1;
      return this.readBlock(Math.min(c1, c2), Math.min(r1, r2), Math.abs(c2 - c1) + 1, Math.abs(r2 - r1) + 1);
    });
  }

  xoffset(ast: FunctionAst, state: State): Result {
    return this.run(ast, state, "XOFFSET", (_ref: V, rows: number, cols: number, height?: number, width?: number) => {
      // Адресу вихідного посилання беремо із синтаксичного дерева: значення діапазону адреси не зберігає.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const node: any = (ast.args as any)[0];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const base = (state as any).formulaAddress;
      if (!node?.start || !node?.end) return VALUE();
      const start = node.start.toSimpleCellAddress(base);
      const end = node.end.toSimpleCellAddress(base);
      const h = height ?? end.row - start.row + 1;
      const w = width ?? end.col - start.col + 1;
      const row = start.row + rows;
      const col = start.col + cols;
      if (row < 0 || col < 0 || h < 1 || w < 1) return new CellError(ErrorType.REF);
      return this.readBlock(col, row, w, h);
    });
  }

  mode(ast: FunctionAst, state: State): Result {
    return this.run(ast, state, "MODE", (...args: V[]) => {
      const values = args.flatMap((a) => flat(gridOf(a))).filter((v): v is number => typeof v === "number");
      const counts = new Map<number, number>();
      for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
      let best: number | undefined;
      let bestCount = 1;
      for (const v of values) if ((counts.get(v) as number) > bestCount) [best, bestCount] = [v, counts.get(v) as number];
      return best === undefined ? NA() : best;
    });
  }

  rank(ast: FunctionAst, state: State): Result {
    return this.run(ast, state, "RANK", (x: number, ref: V, order: number) => {
      const values = nums(gridOf(ref));
      if (!values.includes(x)) return NA();
      return 1 + values.filter((v) => (order ? v < x : v > x)).length;
    });
  }

  private regression(ys: number[], xs: number[]) {
    const n = ys.length;
    if (n !== xs.length || n < 2) return undefined;
    const mx = mean(xs);
    const my = mean(ys);
    const sxx = xs.reduce((s, x) => s + (x - mx) ** 2, 0);
    if (sxx === 0) return undefined;
    const slope = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0) / sxx;
    return { slope, intercept: my - slope * mx };
  }
  forecast(ast: FunctionAst, state: State): Result {
    return this.run(ast, state, "FORECAST", (x: number, ys: V, xs: V) => {
      const fit = this.regression(nums(gridOf(ys)), nums(gridOf(xs)));
      return fit ? fit.intercept + fit.slope * x : DIV0();
    });
  }
  trend(ast: FunctionAst, state: State): Result {
    return this.run(ast, state, "TREND", (ys: V, xs?: V, newXs?: V) => {
      const y = nums(gridOf(ys));
      const xGrid = xs === undefined ? y.map((_, i) => [i + 1]) : gridOf(xs);
      const fit = this.regression(y, nums(xGrid));
      if (!fit) return DIV0();
      const target = newXs === undefined ? xGrid : gridOf(newXs);
      return SimpleRangeValue.onlyValues(target.map((row) => row.map((x) => fit.intercept + fit.slope * (x as number))));
    });
  }
  trendSize(ast: { args: V[] }, state: State) {
    const s = this.sizeOf(ast.args[ast.args.length > 2 ? 2 : ast.args.length > 1 ? 1 : 0], state);
    return this.arraySize(s.width, s.height);
  }

  groupby(ast: FunctionAst, state: State): Result {
    return this.run(ast, state, "GROUPBY", (rowFields: V, values: V, fn: string, headers: number | undefined, totalDepth: number, sortOrder: number) => {
      const keys = gridOf(rowFields);
      const vals = gridOf(values);
      if (keys.length !== vals.length) return VALUE();
      const err = firstError(keys) ?? firstError(vals);
      if (err) return err;
      const hasHeaders = headers === undefined ? typeof keys[0][0] === "string" && typeof vals[0][0] === "string" : headers === 1 || headers === 3;
      const showHeaders = headers === undefined ? hasHeaders : headers === 3;
      const body = hasHeaders ? 1 : 0;
      const groups = new Map<string, { key: V[]; items: V[] }>();
      for (let r = body; r < keys.length; r++) {
        const id = JSON.stringify(keys[r].map((k) => (typeof k === "string" ? k.toLowerCase() : k)));
        if (!groups.has(id)) groups.set(id, { key: keys[r], items: [] });
        groups.get(id)?.items.push(vals[r][0]);
      }
      let out = [...groups.values()].map((g) => [...g.key, applyNamed(fn, g.items)]);
      const col = Math.abs(sortOrder) - 1;
      if (sortOrder) out.sort((a, b) => compareValues(a[col], b[col]) * (sortOrder < 0 ? -1 : 1));
      if (totalDepth) {
        const all = vals.slice(body).map((r) => r[0]);
        out = [...out, [...keys[0].map((_, i) => (i === 0 ? "Total" : "")), applyNamed(fn, all)]];
      }
      if (showHeaders) out = [[...keys[0].map((_, i) => (hasHeaders ? keys[0][i] : "")), hasHeaders ? vals[0][0] : ""], ...out];
      return SimpleRangeValue.onlyValues(out);
    });
  }
  groupbySize(ast: { args: V[] }, state: State) {
    const a = this.sizeOf(ast.args[0], state);
    return this.arraySize(a.width + 1, a.height + 2);
  }

  pivotby(ast: FunctionAst, state: State): Result {
    return this.run(ast, state, "PIVOTBY", (rowFields: V, colFields: V, values: V, fn: string, headers: number | undefined, rowTotals: number, colTotals: number) => {
      const rows = gridOf(rowFields);
      const cols = gridOf(colFields);
      const vals = gridOf(values);
      if (rows.length !== vals.length || cols.length !== vals.length) return VALUE();
      const err = firstError(rows) ?? firstError(cols) ?? firstError(vals);
      if (err) return err;
      const hasHeaders = headers === undefined ? typeof rows[0][0] === "string" && typeof vals[0][0] === "string" : headers === 1 || headers === 3;
      const body = hasHeaders ? 1 : 0;
      const rowKeys: V[] = [];
      const colKeys: V[] = [];
      const cell = new Map<string, V[]>();
      const idOf = (a: V, b: V) => JSON.stringify([typeof a === "string" ? a.toLowerCase() : a, typeof b === "string" ? b.toLowerCase() : b]);
      for (let r = body; r < rows.length; r++) {
        const rk = rows[r][0];
        const ck = cols[r][0];
        if (!rowKeys.some((k) => sameValue(k, rk))) rowKeys.push(rk);
        if (!colKeys.some((k) => sameValue(k, ck))) colKeys.push(ck);
        const id = idOf(rk, ck);
        cell.set(id, [...(cell.get(id) ?? []), vals[r][0]]);
      }
      rowKeys.sort((a, b) => compareValues(a, b));
      colKeys.sort((a, b) => compareValues(a, b));
      const colTotal = (ck: V) => applyNamed(fn, [...cell.entries()].filter(([id]) => sameValue(JSON.parse(id)[1], ck)).flatMap(([, v]) => v));
      const out: Grid = [[hasHeaders ? rows[0][0] : "", ...colKeys, ...(rowTotals ? ["Total"] : [])]];
      for (const rk of rowKeys) {
        const line = colKeys.map((ck) => (cell.has(idOf(rk, ck)) ? applyNamed(fn, cell.get(idOf(rk, ck)) as V[]) : ""));
        const rowAll = applyNamed(fn, [...cell.entries()].filter(([id]) => sameValue(JSON.parse(id)[0], rk)).flatMap(([, v]) => v));
        out.push([rk, ...line, ...(rowTotals ? [rowAll] : [])]);
      }
      if (colTotals) out.push(["Total", ...colKeys.map(colTotal), ...(rowTotals ? [applyNamed(fn, vals.slice(body).map((r) => r[0]))] : [])]);
      return SimpleRangeValue.onlyValues(out);
    });
  }
  pivotbySize(ast: { args: V[] }, state: State) {
    const a = this.sizeOf(ast.args[0], state);
    return this.arraySize(a.height + 2, a.height + 2);
  }
}

/** ДВССЫЛ з прямими посиланнями обробляється в rewrite.ts (текстова підстановка адреси). */
let registered = false;
export function registerExtras() {
  if (registered) return;
  registered = true;
  const en: Record<string, string> = {};
  const ru: Record<string, string> = {};
  for (const name of Object.keys(ExcelExtrasPlugin.implementedFunctions)) {
    en[name] = name;
    ru[name] = CUSTOM_FUNCTIONS[name] ?? name;
  }
  // Замінюємо вбудовані INT, FILTER, SORT і SPLIT під поведінку Excel/Google Sheets.
  for (const builtin of ["INT", "FILTER", "SORT", "SPLIT"]) {
    try {
      HyperFormula.unregisterFunction(builtin);
    } catch {
      /* функції могло не бути */
    }
  }
  ru.INT = "ЦЕЛОЕ";
  ru.FILTER = "ФИЛЬТР";
  ru.SORT = "СОРТ";
  ru.SPLIT = "SPLIT";
  HyperFormula.registerFunctionPlugin(ExcelExtrasPlugin, { enGB: en, ruRU: ru });
}

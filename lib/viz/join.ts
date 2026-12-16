import type { Row, Table } from "./toy";

export type JoinType = "INNER" | "LEFT" | "RIGHT" | "FULL" | "CROSS" | "ANTI";

export interface ResultRow {
  left: Row | null;
  right: Row | null;
}

/** Один крок анімації: який рядок лівої таблиці розглядаємо, кого знайшли праворуч і що потрапило в результат. */
export interface JoinStep {
  leftIndex: number | null;
  rightIndices: number[];
  produced: ResultRow[];
  note: string;
}

export interface JoinTrace {
  steps: JoinStep[];
  result: ResultRow[];
}

const plural = (n: number, a: string, b: string, c: string) => {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return a;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return b;
  return c;
};

const rowsWord = (n: number) => `${n} ${plural(n, "рядок", "рядки", "рядків")}`;

/** NULL ніколи не дорівнює NULL, тому рядки з порожнім ключем пари не знаходять. */
export function matches(left: Row, right: Row, leftKey: string, rightKey: string) {
  const a = left[leftKey];
  const b = right[rightKey];
  return a !== null && a !== undefined && b !== null && b !== undefined && a === b;
}

export function computeJoin(type: JoinType, left: Table, right: Table, leftKey: string, rightKey: string): JoinTrace {
  const steps: JoinStep[] = [];
  const result: ResultRow[] = [];
  const rightMatched = new Set<number>();

  left.rows.forEach((l, i) => {
    if (type === "CROSS") {
      const produced = right.rows.map((r) => ({ left: l, right: r }));
      steps.push({
        leftIndex: i,
        rightIndices: right.rows.map((_, j) => j),
        produced,
        note: `Рядок ${i + 1} зліва поєднується з кожним рядком справа: ${rowsWord(produced.length)}.`,
      });
      result.push(...produced);
      return;
    }

    const hits = right.rows.map((r, j) => ({ r, j })).filter(({ r }) => matches(l, r, leftKey, rightKey));
    hits.forEach(({ j }) => rightMatched.add(j));

    let produced: ResultRow[] = [];
    let note: string;
    if (type === "ANTI") {
      if (hits.length === 0) {
        produced = [{ left: l, right: null }];
        note = `Пари праворуч немає — рядок потрапляє в результат (це і є «без пари»).`;
      } else {
        note = `Пара є (${rowsWord(hits.length)}) — рядок відкидається.`;
      }
    } else if (hits.length > 0) {
      produced = hits.map(({ r }) => ({ left: l, right: r }));
      note =
        hits.length === 1
          ? `Знайшлася одна пара — до результату додається 1 рядок.`
          : `Знайшлося пар: ${hits.length}. Лівий рядок повторюється для кожної — до результату додається ${rowsWord(hits.length)}.`;
    } else if (type === "LEFT" || type === "FULL") {
      produced = [{ left: l, right: null }];
      note = `Пари праворуч немає. LEFT/FULL зберігають лівий рядок, а праву частину заповнюють NULL.`;
    } else {
      note = `Пари праворуч немає. ${type === "RIGHT" ? "RIGHT JOIN" : "INNER JOIN"} цей рядок не бере.`;
    }
    steps.push({ leftIndex: i, rightIndices: hits.map(({ j }) => j), produced, note });
    result.push(...produced);
  });

  if (type === "RIGHT" || type === "FULL") {
    right.rows.forEach((r, j) => {
      if (rightMatched.has(j)) return;
      const produced = [{ left: null, right: r }];
      steps.push({
        leftIndex: null,
        rightIndices: [j],
        produced,
        note: `Правий рядок ${j + 1} не знайшов пари зліва. ${type === "RIGHT" ? "RIGHT" : "FULL"} JOIN зберігає його, заповнюючи ліву частину NULL.`,
      });
      result.push(...produced);
    });
  }

  return { steps, result };
}

export const JOIN_SQL: Record<JoinType, string> = {
  INNER: "INNER JOIN",
  LEFT: "LEFT JOIN",
  RIGHT: "RIGHT JOIN",
  FULL: "FULL OUTER JOIN",
  CROSS: "CROSS JOIN",
  ANTI: "LEFT JOIN",
};

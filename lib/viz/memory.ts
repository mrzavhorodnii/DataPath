/**
 * Сценарії для візуалізатора моделі пам’яті Python: як імена посилаються на об’єкти.
 * Кожен сценарій — реальний код і покроковий стан. Підсумковий стан звіряється з справжнім Python
 * у `bun run verify:exercises --python` (значення через repr, ідентичність через `is`).
 */

export interface MemObject {
  type: string;
  repr: string;
  mutable: boolean;
  /** Ідентифікатори об’єктів, на які посилається контейнер (елементи списку). */
  children?: string[];
}

export interface MemStep {
  /** Номер рядка коду, що виконується (з нуля); -1 — початковий стан. */
  line: number;
  /** Ім’я → ідентифікатор об’єкта. Імена з пробілом — змінні всередині функції (у перевірці не беруть участі). */
  names: Record<string, string>;
  objects: Record<string, MemObject>;
  note: string;
}

export interface MemScenario {
  id: string;
  title: string;
  /** Рядки коду для показу. */
  lines: string[];
  steps: MemStep[];
  /** Python-вирази, які після виконання всього коду мають бути істинними (перевіряються в Pyodide). */
  checks: string[];
}

const list = (repr: string, children?: string[]): MemObject => ({ type: "list", repr, mutable: true, children });
const int = (n: number): MemObject => ({ type: "int", repr: String(n), mutable: false });

export const MEMORY_SCENARIOS: MemScenario[] = [
  {
    id: "alias",
    title: "b = a — це не копія",
    lines: ["a = [1, 2, 3]", "b = a", "b.append(4)", "print(a)  # [1, 2, 3, 4]"],
    steps: [
      { line: 0, names: { a: "o1" }, objects: { o1: list("[1, 2, 3]") }, note: "Створено список, ім’я a вказує на нього." },
      { line: 1, names: { a: "o1", b: "o1" }, objects: { o1: list("[1, 2, 3]") }, note: "b = a не копіює список: обидва імені вказують на один і той самий об’єкт." },
      { line: 2, names: { a: "o1", b: "o1" }, objects: { o1: list("[1, 2, 3, 4]") }, note: "append змінює сам об’єкт. Зміна видна через обидва імені." },
      { line: 3, names: { a: "o1", b: "o1" }, objects: { o1: list("[1, 2, 3, 4]") }, note: "a теж змінився: об’єкт один. Так само поводиться df2 = df у Pandas." },
    ],
    checks: ["a is b", "a == [1, 2, 3, 4]"],
  },
  {
    id: "copy",
    title: "copy() створює новий об’єкт",
    lines: ["a = [1, 2, 3]", "b = a.copy()", "b.append(4)", "print(a)  # [1, 2, 3]"],
    steps: [
      { line: 0, names: { a: "o1" }, objects: { o1: list("[1, 2, 3]") }, note: "Створено список, ім’я a вказує на нього." },
      { line: 1, names: { a: "o1", b: "o2" }, objects: { o1: list("[1, 2, 3]"), o2: list("[1, 2, 3]") }, note: "copy() створив новий об’єкт з тими самими значеннями: імена вказують на різні об’єкти." },
      { line: 2, names: { a: "o1", b: "o2" }, objects: { o1: list("[1, 2, 3]"), o2: list("[1, 2, 3, 4]") }, note: "append змінює лише той об’єкт, на який вказує b." },
      { line: 3, names: { a: "o1", b: "o2" }, objects: { o1: list("[1, 2, 3]"), o2: list("[1, 2, 3, 4]") }, note: "a не змінився. Для незалежної копії DataFrame використовуйте df.copy()." },
    ],
    checks: ["a is not b", "a == [1, 2, 3]", "b == [1, 2, 3, 4]"],
  },
  {
    id: "immutable",
    title: "Незмінні типи: число створюється заново",
    lines: ["x = 10", "y = x", "y += 1", "print(x, y)  # 10 11"],
    steps: [
      { line: 0, names: { x: "o1" }, objects: { o1: int(10) }, note: "Ім’я x вказує на об’єкт-число 10." },
      { line: 1, names: { x: "o1", y: "o1" }, objects: { o1: int(10) }, note: "y вказує на той самий об’єкт 10." },
      { line: 2, names: { x: "o1", y: "o2" }, objects: { o1: int(10), o2: int(11) }, note: "Числа незмінні: y += 1 створює новий об’єкт 11, і ім’я y перемикається на нього." },
      { line: 3, names: { x: "o1", y: "o2" }, objects: { o1: int(10), o2: int(11) }, note: "x залишилося 10. З незмінними типами (int, str, tuple) такого сюрпризу, як зі списком, не буває." },
    ],
    checks: ["x == 10", "y == 11", "x is not y"],
  },
  {
    id: "shallow",
    title: "Поверхнева копія: вкладені списки спільні",
    lines: ["a = [[1, 2], [3]]", "b = a.copy()", "b[0].append(99)", "print(a)  # [[1, 2, 99], [3]]"],
    steps: [
      { line: 0, names: { a: "o1" }, objects: { o1: list("[[1, 2], [3]]", ["o2", "o3"]), o2: list("[1, 2]"), o3: list("[3]") }, note: "Зовнішній список зберігає посилання на два внутрішні списки." },
      { line: 1, names: { a: "o1", b: "o4" }, objects: { o1: list("[[1, 2], [3]]", ["o2", "o3"]), o2: list("[1, 2]"), o3: list("[3]"), o4: list("[[1, 2], [3]]", ["o2", "o3"]) }, note: "copy() скопіював лише зовнішній список: внутрішні списки в a і b спільні." },
      { line: 2, names: { a: "o1", b: "o4" }, objects: { o1: list("[[1, 2, 99], [3]]", ["o2", "o3"]), o2: list("[1, 2, 99]"), o3: list("[3]"), o4: list("[[1, 2, 99], [3]]", ["o2", "o3"]) }, note: "Ми змінили внутрішній список через b — він спільний, тому зміна видна і в a." },
      { line: 3, names: { a: "o1", b: "o4" }, objects: { o1: list("[[1, 2, 99], [3]]", ["o2", "o3"]), o2: list("[1, 2, 99]"), o3: list("[3]"), o4: list("[[1, 2, 99], [3]]", ["o2", "o3"]) }, note: "Для повністю незалежної копії вкладених структур потрібен copy.deepcopy." },
    ],
    checks: ["a is not b", "a[0] is b[0]", "a == [[1, 2, 99], [3]]"],
  },
  {
    id: "function",
    title: "Функція отримує посилання на об’єкт",
    lines: ["def add(lst, x):", "    lst.append(x)", "items = [1]", "add(items, 2)", "print(items)  # [1, 2]"],
    steps: [
      { line: 2, names: { items: "o1" }, objects: { o1: list("[1]") }, note: "Створено список items." },
      { line: 3, names: { items: "o1", "lst (у add)": "o1" }, objects: { o1: list("[1]") }, note: "Під час виклику параметр lst вказує на той самий об’єкт, що й items: дані не копіюються." },
      { line: 1, names: { items: "o1", "lst (у add)": "o1" }, objects: { o1: list("[1, 2]") }, note: "append всередині функції змінює спільний об’єкт." },
      { line: 4, names: { items: "o1" }, objects: { o1: list("[1, 2]") }, note: "Функція завершилася, ім’я lst зникло, але список змінено: items тепер [1, 2]. Тому функції, що змінюють аргумент, мають бути явними." },
    ],
    checks: ["items == [1, 2]"],
  },
];

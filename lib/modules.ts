export type ModuleSlug =
  | "sql"
  | "python"
  | "pandas"
  | "statistics"
  | "metrics"
  | "sheets"
  | "interview";

export interface ModuleInfo {
  slug: ModuleSlug;
  /** Номер модуля в навчальному плані (1–7). */
  number: number;
  title: string;
  short: string;
  description: string;
  /** Що людина вміє після модуля — іде на картки й дорожню карту. */
  outcomes: string[];
  /** Модулі, які краще пройти до цього. */
  requires: ModuleSlug[];
  /** Етап на дорожній карті (індекс у `STAGES`). Етапи йдуть у порядку номерів модулів. */
  stage: number;
  /** Фаза розробки, в якій наповнюється контент модуля. */
  phase: number;
}

export const MODULES: ModuleInfo[] = [
  {
    slug: "sql",
    number: 1,
    title: "PostgreSQL",
    short: "SQL",
    description:
      "Від SELECT і JOIN до CTE, віконних функцій та індексів. Усе виконується прямо в браузері.",
    outcomes: [
      "Писати аналітичні запити будь-якої складності",
      "Впевнено використовувати JOIN, CTE і віконні функції",
      "Розв’язувати завдання на когорти, воронки та сегментацію",
    ],
    requires: [],
    stage: 0,
    phase: 4,
  },
  {
    slug: "python",
    number: 2,
    title: "Python для аналітика",
    short: "Python",
    description:
      "Рівно стільки Python, скільки потрібно аналітику: типи, функції, файли, обробка помилок і NumPy.",
    outcomes: [
      "Писати скрипти для обробки даних",
      "Працювати з файлами CSV і JSON",
      "Використовувати NumPy замість повільних циклів",
    ],
    requires: [],
    stage: 0,
    phase: 5,
  },
  {
    slug: "pandas",
    number: 3,
    title: "Pandas для аналітики",
    short: "Pandas",
    description:
      "Аналітичний Pandas від колонкової моделі та швидких groupby/merge до чистих пайплайнів, JSON, merge_asof, вікон, графіків і оптимізації пам’яті.",
    outcomes: [
      "Будувати відтворювані пайплайни: groupby, merge з validate, merge_asof і method chaining",
      "Чистити «брудні» таблиці, текст, JSON-поля й відновлювати календар часових рядів",
      "Рахувати віконні метрики, зведені таблиці, графіки й контролювати пам’ять на великих вивантаженнях",
    ],
    requires: ["python", "sql"],
    stage: 1,
    phase: 5,
  },
  {
    slug: "statistics",
    number: 4,
    title: "Статистика та A/B-тести",
    short: "Статистика",
    description:
      "Як обрати показник, оцінити невизначеність і вирішити, чи варто запускати зміну за результатами A/B-тесту.",
    outcomes: [
      "Правильно інтерпретувати p-value та довірчі інтервали",
      "Розрахувати розмір вибірки, прискорити тест через CUPED і розібрати A/B-тест на SQL та Pandas",
      "Не потрапляти в типові пастки аналізу й відрізняти кореляцію від причинності",
    ],
    requires: ["sql", "python", "pandas"],
    stage: 1,
    phase: 6,
  },
  {
    slug: "metrics",
    number: 5,
    title: "Бізнес- та продуктові метрики",
    short: "Метрики",
    description:
      "Від визначення метрики до розслідування падіння виручки. Звіряємо розрахунки в SQL і Pandas та перевіряємо гіпотези за сегментами.",
    outcomes: [
      "Рахувати й інтерпретувати продуктові та фінансові метрики",
      "Будувати дерево метрик, когорти й воронки",
      "Відрізняти помилки даних від змін у поведінці клієнтів",
    ],
    requires: ["sql", "pandas"],
    stage: 1,
    phase: 6,
  },
  {
    slug: "sheets",
    number: 6,
    title: "Google Таблиці",
    short: "Google Таблиці",
    description:
      "Google Таблиці для аналітика: від посилань, умовних сум і очищення даних до XLOOKUP, масивів, QUERY, зведених таблиць та інтерактивного звіту ShopFlow.",
    outcomes: [
      "Імпортувати, перевіряти й очищати дані без ручних правок",
      "Будувати розрахунки через SUMIFS, XLOOKUP, FILTER/SORT/UNIQUE і QUERY",
      "Збирати зведені таблиці, візуалізації та захищені управлінські звіти",
    ],
    requires: [],
    stage: 2,
    phase: 7,
  },
  {
    slug: "interview",
    number: 7,
    title: "Співбесіда та кар’єра",
    short: "Співбесіда",
    description:
      "Воронка найму, резюме, поведінкові відповіді STAR, продуктові кейси, live-coding з SQL і Pandas, тестове завдання, банк питань і пробний тест.",
    outcomes: [
      "Пройти технічне інтерв’ю, live-coding і тестове завдання",
      "Структурно розбирати продуктові кейси та падіння метрик уголос",
      "Скласти сильне резюме з цифрами й упевнено відповідати на поведінкові питання",
    ],
    requires: ["statistics", "metrics", "sheets"],
    stage: 3,
    phase: 9,
  },
];

/** Етапи дорожньої карти: модулі всередині етапу йдуть за номерами, етапи — підряд. */
export const STAGES = [
  { title: "Базові інструменти", text: "SQL і Python — те, без чого аналітика не починається" },
  { title: "Аналіз даних", text: "Pandas, статистика та A/B-тести, продуктові й бізнес-метрики" },
  { title: "Таблиці та звітність", text: "Формули, очищення даних, QUERY, зведені та управлінські звіти в Google Таблицях" },
  { title: "Кар’єра", text: "Резюме, співбесіди, live-coding і тестові завдання" },
] as const;

export const MODULE_SLUGS = MODULES.map((m) => m.slug);

const bySlug = new Map(MODULES.map((m) => [m.slug, m]));

export function getModule(slug: string): ModuleInfo | undefined {
  return bySlug.get(slug as ModuleSlug);
}

export function isModuleSlug(slug: string): slug is ModuleSlug {
  return bySlug.has(slug as ModuleSlug);
}

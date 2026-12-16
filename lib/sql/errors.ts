/** Переклад типових помилок PostgreSQL українською з підказкою, що робити. */

export interface PgErrorLike {
  message: string;
  code?: string;
  detail?: string;
  hint?: string;
  position?: number;
}

export interface TranslatedError {
  /** Короткий заголовок. */
  title: string;
  /** Пояснення і порада українською. */
  message: string;
  /** Початкове повідомлення PostgreSQL. */
  original: string;
}

type Rule = { test: RegExp; title: string; build: (m: RegExpMatchArray, e: PgErrorLike) => string };

const q = (s: string) => `«${s}»`;

const RULES: Rule[] = [
  {
    test: /^syntax error at end of input/i,
    title: "Синтаксична помилка",
    build: () => "Запит обірвався раніше, ніж закінчилася конструкція. Перевірте, що закриті всі дужки та лапки і нічого не пропущено в кінці.",
  },
  {
    test: /^syntax error at or near "([\s\S]*)"/i,
    title: "Синтаксична помилка",
    build: (m) =>
      `PostgreSQL не зрозумів запит поруч із ${q(m[1])}. Часті причини: зайва або пропущена кома, незакрита дужка, ключове слово не на своєму місці або друкарська помилка.`,
  },
  {
    test: /^relation "(.*)" does not exist/i,
    title: "Таблицю не знайдено",
    build: (m) =>
      `Таблиці або подання ${q(m[1])} немає в базі. Перевірте написання назви: список таблиць і стовпців є на сторінці «Датасети».`,
  },
  {
    test: /^column "(.*)" does not exist/i,
    title: "Стовпець не знайдено",
    build: (m, e) => {
      const maybe = e.hint?.match(/column "(.*?)"/i);
      return `Стовпця ${q(m[1])} немає в таблицях запиту.${maybe ? ` Можливо, ви мали на увазі ${q(maybe[1])}.` : ""} Перевірте назву й аліас таблиці.`;
    },
  },
  {
    test: /^column reference "(.*)" is ambiguous/i,
    title: "Неоднозначний стовпець",
    build: (m) => `Стовпець ${q(m[1])} є одразу в кількох таблицях запиту. Вкажіть, з якої брати: таблиця.${m[1]} або аліас.${m[1]}.`,
  },
  {
    test: /^missing FROM-clause entry for table "(.*)"/i,
    title: "Таблиця не вказана в FROM",
    build: (m) => `Ви звертаєтеся до ${q(m[1])}, але цю таблицю (або її аліас) не оголошено у FROM або JOIN.`,
  },
  {
    test: /^column "(.*)" must appear in the GROUP BY clause or be used in an aggregate function/i,
    title: "Стовпець потрібно згрупувати",
    build: (m) =>
      `У запиті є GROUP BY, тому кожен стовпець у SELECT має бути або в GROUP BY, або всередині агрегатної функції (SUM, COUNT, MAX…). Стовпець ${q(m[1])} не відповідає жодній з умов.`,
  },
  {
    test: /^aggregate functions are not allowed in WHERE/i,
    title: "Агрегат у WHERE",
    build: () => "Агрегатні функції (SUM, COUNT, AVG…) не можна використовувати в WHERE: він працює до групування. Для умов за агрегатами використовуйте HAVING.",
  },
  {
    test: /^window functions are not allowed in (WHERE|HAVING|GROUP BY)/i,
    title: "Віконна функція не на своєму місці",
    build: (m) => `Віконні функції не можна використовувати в ${m[1]}. Обчисліть їх у підзапиті або CTE, а фільтруйте вже зовні.`,
  },
  {
    test: /^division by zero/i,
    title: "Ділення на нуль",
    build: () => "У виразі є ділення на 0. Захиститися можна через NULLIF(знаменник, 0): тоді результат буде NULL замість помилки.",
  },
  {
    test: /^invalid input syntax for type (\w+): "(.*)"/i,
    title: "Неправильне значення для типу",
    build: (m) => `Значення ${q(m[2])} не можна перетворити на тип ${m[1]}. Перевірте, чи в стовпці лежать дані потрібного виду, і тип у порівнянні або CAST.`,
  },
  {
    test: /^operator does not exist: (.*)/i,
    title: "Оператор не пасує до типів",
    build: (m) =>
      `Оператор не визначено для таких типів даних (${m[1]}). Зазвичай це означає, що порівнюються або додаються значення різних типів, наприклад текст і число. Приведіть їх до одного типу через CAST або ::.`,
  },
  {
    test: /^function (.*) does not exist/i,
    title: "Функцію не знайдено",
    build: (m) =>
      `Функції ${m[1]} немає, або вона не приймає аргументи таких типів. Перевірте назву функції та типи аргументів, за потреби приведіть їх через CAST.`,
  },
  {
    test: /^more than one row returned by a subquery used as an expression/i,
    title: "Підзапит повернув більше одного рядка",
    build: () => "Підзапит на місці, де потрібне одне значення, повернув кілька рядків. Додайте умову, LIMIT 1 або агрегатну функцію — або використовуйте IN/ANY замість =.",
  },
  {
    test: /^subquery has too many columns/i,
    title: "У підзапиті забагато стовпців",
    build: () => "Підзапит в IN або порівнянні має повертати рівно один стовпець.",
  },
  {
    test: /^each (UNION|INTERSECT|EXCEPT) query must have the same number of columns/i,
    title: "Різна кількість стовпців",
    build: (m) => `У ${m[1]} у всіх запитів має бути однакова кількість стовпців, а типи — сумісні.`,
  },
  {
    test: /^relation "(.*)" already exists/i,
    title: "Таблиця вже існує",
    build: (m) => `Об’єкт ${q(m[1])} вже створено. Видаліть його через DROP TABLE або використовуйте іншу назву.`,
  },
  {
    test: /^null value in column "(.*)".*violates not-null constraint/i,
    title: "Порушено обмеження NOT NULL",
    build: (m) => `Стовпець ${q(m[1])} не може бути порожнім, а ви намагаєтеся записати NULL.`,
  },
  {
    test: /^duplicate key value violates unique constraint "(.*)"/i,
    title: "Порушено унікальність",
    build: (m, e) => `Таке значення вже є, а обмеження ${q(m[1])} вимагає унікальності.${e.detail ? ` ${e.detail}` : ""}`,
  },
  {
    test: /violates foreign key constraint "(.*)"/i,
    title: "Порушено зовнішній ключ",
    build: (m, e) => `Значення посилається на рядок, якого немає в пов’язаній таблиці (або рядок не можна видалити, поки на нього посилаються). Обмеження: ${q(m[1])}.${e.detail ? ` ${e.detail}` : ""}`,
  },
  {
    test: /violates check constraint "(.*)"/i,
    title: "Порушено умову CHECK",
    build: (m) => `Значення не проходить перевірку ${q(m[1])}.`,
  },
  {
    test: /^cannot execute (\w+(?: \w+)?) in a read-only transaction/i,
    title: "База лише для читання",
    build: (m) =>
      `У цій пісочниці не можна змінювати дані (${m[1]}): вона спільна для всієї сторінки. Для експериментів з INSERT, UPDATE, DELETE і CREATE використовуйте режим із кнопкою «Скинути базу».`,
  },
  {
    test: /^canceling statement due to statement timeout/i,
    title: "Запит виконувався занадто довго",
    build: () => "Запит перевищив ліміт часу. Додайте фільтри, LIMIT або спростіть з’єднання.",
  },
  {
    test: /^permission denied/i,
    title: "Немає прав",
    build: () => "У пісочниці немає прав на цю дію.",
  },
  {
    test: /^type "(.*)" does not exist/i,
    title: "Тип не знайдено",
    build: (m) => `Типу даних ${q(m[1])} немає. Перевірте назву типу.`,
  },
  {
    test: /^(?:invalid input syntax for type timestamp|date\/time field value out of range|invalid input syntax for type date)(?:: "(.*)")?/i,
    title: "Неправильна дата",
    build: (m) => `${m[1] ? `Значення ${q(m[1])} не` : "Значення не"} схоже на дату або час. Використовуйте формат 'РРРР-ММ-ДД' або 'РРРР-ММ-ДД ГГ:ХХ:СС'.`,
  },
];

export function translateSqlError(error: PgErrorLike): TranslatedError {
  const original = error.message.trim();
  for (const rule of RULES) {
    const m = original.match(rule.test);
    if (m) return { title: rule.title, message: rule.build(m, error), original };
  }
  return {
    title: "Помилка PostgreSQL",
    message: "Запит не виконався. Нижче — оригінальне повідомлення PostgreSQL: воно зазвичай називає причину й місце.",
    original,
  };
}

/** Рядок і стовпець за зсувом `position` (від 1, як у PostgreSQL). */
export function locateError(sql: string, position: number | undefined): { line: number; column: number } | null {
  if (!position || position < 1 || position > sql.length + 1) return null;
  const before = sql.slice(0, position - 1);
  const lines = before.split("\n");
  return { line: lines.length, column: lines[lines.length - 1].length + 1 };
}

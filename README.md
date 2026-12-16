# DataPath

Інтерактивна платформа українською мовою: шлях від нуля до Junior → Middle дата-аналітика
(SQL, Python, Pandas, статистика, метрики, Google Таблиці, співбесіда).

Повністю статичний сайт: Next.js 15 (App Router) + TypeScript + Tailwind CSS 4 + MDX.
Прогрес зберігається в `localStorage` браузера, бекенду немає.

## Запуск

Потрібні [Bun](https://bun.sh) 1.2+ (менеджер пакетів і запуск скриптів) та Node.js 20+ (на ньому працюють Next.js, tsx і тести `node --test`, тому тести — `bun run test`, а не `bun test`).

```bash
bun install
bun run dev            # http://localhost:3000
```

```bash
bun run build          # перевірка контенту + статична збірка в out/
bun run check:content  # лише перевірка контенту (посилання, квізи, порядок завдань, довжина варіантів відповіді)
bun run check:sql-order     # в уроках SQL лише пройдені конструкції
bun run check:sheets-order   # порядок введення формул Google Таблиць
bun run check:python-order  # те саме для Python і Pandas
bun run dataset        # перегенерувати датасет ShopFlow (детерміновано)
bun run verify:dataset # завантажити датасет у PGlite і прогнати перевірки
bun run test           # юніт-тести: автоперевірка, переклад помилок SQL, формули та рушій таблиць
bun run verify:exercises            # розв’язки завдань і приклади пісочниць на PGlite та HyperFormula
bun run verify:exercises --python   # плюс Python на Pyodide (потрібен інтернет)
bun run typecheck
bun run lint
```

Зібраний сайт лежить у `out/` і відкривається будь-яким статичним сервером (`bunx serve out`).

## Публікація на GitHub Pages

Workflow `.github/workflows/pages.yml` збирає сайт і викладає його на GitHub Pages після кожного push у гілку `main`.
Один раз увімкніть у репозиторії: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
Сайт відкриється за адресою `https://логін.github.io/назва-репозиторію/`.

Префікс адреси workflow передає в `NEXT_PUBLIC_BASE_PATH`. Шляхи до файлів із `public/` у коді пишіть через `withBase()` з `lib/base-path.ts`,
а у воркерах — відносно адреси воркера. `<Link>` і `router.push` додають префікс самі.
Локально перевірити збірку з префіксом: `NEXT_PUBLIC_BASE_PATH=/назва-репозиторію bun run build`.

Прогрес зберігається лише в браузері відвідувача (`localStorage`), окремо для кожної адреси сайту. Перенести його можна через «Експорт / Імпорт JSON».

## Структура

```
app/                       маршрути Next.js
  [module]/                сторінка модуля та уроки (/sql, /sql/tables-and-keys)
  glossary, datasets, playground, cheatsheets
  search-index.json/       пошуковий індекс, збирається на етапі збірки
  mock-test.json/          питання та кейси пробного тесту
  exercises/[file]/        банк завдань для тренажерів (+ урок-«ворота» для фільтра «Лише пройдені теми»)
components/
  interactive/             Callout, Quiz, Flashcards, Glossary, CodeCompare; exercises.tsx — завдання за id
  sandbox/                 SqlSandbox, PythonSandbox, ExcelSimulator, редактор CodeMirror, завдання з автоперевіркою
  mdx/                     підключення компонентів до MDX, блоки коду
  interview/               LiveCoding, MockTest, InterviewTrainer, SkillChecklist
  lesson/ layout/ search/ progress/ roadmap/ glossary/ ui/
content/{module}/*.mdx     уроки
data/glossary.json         терміни глосарію
data/exercises/*.json      завдання: умова, підказки, еталон, друге розв’язок, розбір; lc-*.json — пул live-coding поза уроками
data/interview/            банк питань (questions.json) і кейси пробного тесту (mock-cases.json)
data/seed/                 schema.sql, toy-data.sql, dictionary.json (словник даних), stats.json
public/datasets/           згенеровані CSV, schema.sql, toy.sql і ZIP для завантаження
public/workers/            воркери SQL (PGlite) і Python (Pyodide) — звичайний JS, без бандлера
public/pglite/             копія збірки PGlite для воркера (створюється скриптом під час встановлення та збірки)
lib/
  sql/ python/ excel/      клієнти воркерів і рушій таблиць, переклад помилок і формул
  grading/compare.ts       порівняння результату користувача з еталоном
  exercises/               типи та завантажувач завдань із data/exercises/*.json
  content.ts               читання та перевірка MDX-уроків
  mdx.tsx                  компіляція MDX (GFM, KaTeX, підсвічування коду)
  modules.ts               список модулів, кольори, залежності
  progress/                збереження прогресу, розрахунок відсотка і пробний тест
scripts/check-content.ts   перевірка посилань, термінів глосарію, id квізів, фільтрів поруч із вікнами (sql-lint)
scripts/check-*-order.ts   «в уроці лише пройдене» для SQL, Google Таблиць, Python і Pandas
scripts/generate-dataset.ts  генератор датасету ShopFlow (seed зафіксовано)
scripts/verify-dataset.ts    перевірка датасету на PostgreSQL (PGlite): FK, змістова цілісність, словник = схема
```

## Як додати урок

Створіть файл `content/<модуль>/NN-slug.mdx` — без правок коду. Числовий префікс файлу
потрібен лише для порядку в папці і в URL не потрапляє (`01-tables-and-keys.mdx` → `/sql/tables-and-keys`).

```mdx
---
title: Назва уроку
section: "1.2 Вибірка даних"     # розділ у сайдбарі
order: 3                           # порядок у межах модуля, унікальний
minutes: 20
level: 1                           # 1, 2 або 3
summary: Одне-два речення для картки, пошуку та опису сторінки.
prerequisites: [sql/tables-and-keys]   # необов’язково
related: [pandas/merge]                 # необов’язково
---

## Навіщо це аналітику
…
```

Доступні в MDX компоненти:

| Компонент | Призначення |
|---|---|
| `<Tip>`, `<Mistake>`, `<Interview>`, `<RealWork>`, `<Intuition>` | Виноски (необов’язковий `title`) |
| `<Quiz id questions={[…]} />` | Міні-квіз, одна або кілька правильних відповідей |
| `<Flashcards id cards={[…]} />` | Картки з повторенням за системою Лейтнера |
| `<Glossary term="join">JOIN</Glossary>` | Термін з підказкою; `term` — id із `data/glossary.json` |
| `<CodeCompare><Bad/><Good/></CodeCompare>` | Неправильно / правильно поруч |
| Блоки коду ```` ```sql ````, формули `$$ … $$` | Підсвічування і KaTeX |

`bun run check:content` (запускається й під час `bun run build`) ловить неіснуючі
`prerequisites`/`related`, невідомі терміни глосарію, биті внутрішні посилання
та повторювані `id` інтерактивів.

## Пісочниці та завдання

Усе виконується в браузері: PostgreSQL (PGlite) і Python (Pyodide) працюють у Web Worker, тому довгий запит можна
зупинити кнопкою. Вільні пісочниці — на сторінках `/playground/*`.

В уроці (MDX):

```mdx
<SqlSandbox code={`SELECT * FROM users LIMIT 5;`} />                 {/* спільна база, лише читання */}
<SqlSandbox dataset="toy" writable code={`UPDATE users SET age = 1;`} />   {/* власна копія бази, можна змінювати */}
<PythonSandbox datasets={["users", "orders"]} code={`orders.head()`} />
<ExcelSimulator data={[["Ціна", "Кільк.", "Сума"], [100, 3, "=A2*B2"]]} />

<SqlExercise id="sql-select-where-01" />       {/* завдання беруться з data/exercises/*.json */}
<PandasExercise id="pandas-orders-by-status" />
<ExcelExercise id="gs-cell-total" />
```

Завдання — це об’єкт у `data/exercises/*.json` (умова, три підказки, еталонний розв’язок, розбір). Перевірка порівнює
результат користувача з результатом еталона: для SQL і Pandas — таблиці (порядок рядків важливий лише при `ordered`),
для Google Таблиць — значення клітинок відповіді та наявність формул. `bun run check:content` перевіряє, що завдання з уроків існують,
а `bun run verify:exercises` виконує всі еталони на справжніх рушіях.


Обмеження:

- Python і пакети (Pandas, NumPy, Matplotlib) завантажуються з CDN jsDelivr під час першого запуску, потрібен інтернет. Версія Pyodide
  зафіксована в `public/workers/python.worker.js`.
- Сітка формул використовує HyperFormula і локальні доповнення з `lib/excel/`. QUERY, ARRAYFORMULA, IMPORTRANGE і операції з документами виконуються в Google Таблицях.
- HyperFormula поширюється за ліцензією GPLv3 або за комерційною ліцензією; у проекті використовується ключ `gpl-v3`, тому весь проект — під GPLv3 (див. «Ліцензія»).

## Датасет ShopFlow

Єдиний навчальний всесвіт для всіх модулів: інтернет-магазин із застосунком і підпискою, 2024–2025 роки,
9 таблиць (≈5 тис. користувачів, ≈30 тис. замовлень, ≈200 тис. подій). Сторінка `/datasets` будується
з `data/seed/dictionary.json` і `stats.json`, ER-діаграма — з того самого словника.

Якщо змінюєте схему, поправте три місця: `data/seed/schema.sql`, `data/seed/dictionary.json`
і генератор; потім `bun run dataset && bun run verify:dataset`. Перевірка звіряє словник із реальною схемою
і переконується, що зовнішні ключі, `CHECK`-обмеження та змістові інваріанти (замовлення не раніше реєстрації тощо) дотримані.

Подробиці про особливості даних для авторів уроків — у `data/seed/NOTES.md`.

## Програма та прогрес

Єдиний порядок модулів задає `lib/modules.ts`. Уроки всередині модуля сортуються за полем `order`.
У `lib/progress/completion.ts` відсоток розраховується за відмітками проходження уроків із поточної програми. Старі відмітки за видаленими адресами до результату не входять. Файли прогресу версії 1 і далі можна імпортувати. Результати тренувань, нотатки, картки та історія пробних тестів зберігаються окремо від відсотка.

В уроках можна додати коротке завдання на інтерпретацію перед практикою. Поле `answer` розкривається після натискання на «Перевірити міркування».

```mdx
<Checkpoint title="Перевірка одиниці аналізу" question="Одне замовлення містить дві позиції. Скільки рядків у таблиці замовлень?" answer="Один. У таблиці позицій буде два рядки." />
```

Для авторів уроків: ad-hoc SQL — `echo "SELECT …" | bun run --silent q` (прапорець `--toy` для іграшкової бази), ad-hoc Python на даних ShopFlow — `echo "код" | node scripts/lib/pycheck.mjs`. Вивід усіх Python-фрагментів уроку — `node --import tsx scripts/lib/lesson-run.mts content/…/NN-slug.mdx`, результати еталонів завдань — `… lesson-run.mts --ex data/exercises/файл.json`; значення формул у навчальній сітці та еталонах завдань на формули — `node --import tsx scripts/lib/xl-run.mts content/sheets/NN-slug.mdx` і `… xl-run.mts --ex data/exercises/файл.json`; швидка перевірка частини контенту — `ONLY=m5-,metrics bun run verify:exercises --python` (префікси id завдань і модулі через кому). Перевірка перед комітом — `bun run check:content && bun run check:sql-order && bun run check:sheets-order && bun run check:python-order && bun run verify:exercises --python`: вона виконує розв’язки всіх завдань, усі фрагменти уроків, що запускаються, звіряє моделі візуалізаторів (DataFrame, пам’ять) і пари «SQL ↔ Pandas» зі справжніми PostgreSQL і Pandas.

## Ліцензія

Код і матеріали курсу поширюються за ліцензією [GNU GPL v3](LICENSE). Сітка формул використовує HyperFormula з ліцензійним ключем `gpl-v3`, тому похідні роботи також мають поширюватися за GPLv3.

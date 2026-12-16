import type { Metadata } from "next";
import { Archive, Database, Download, FileText } from "lucide-react";
import { InteractiveSchema } from "@/components/datasets/InteractiveSchemaLazy";
import { buildSchemaModel, formatBytes, getDictionary, getStats } from "@/lib/datasets";
import { withBase } from "@/lib/base-path";

export const metadata: Metadata = {
  title: "Датасети ShopFlow",
  description:
    "Єдина навчальна база інтернет-магазину ShopFlow: схема, словник даних, ER-діаграма та файли для SQL, Pandas і Google Таблиць.",
};

const BASE = withBase("/datasets/shopflow");

const QUIRKS = [
  "Час зберігається як timestamp без часового поясу і означає київський час. Гроші — у гривнях.",
  "Виручка за позицією = quantity × unit_price − discount. Сума замовлення в таблиці orders не зберігається — її потрібно рахувати.",
  "Події застосунку (events) збираються лише з 1 липня 2025 і лише у користувачів iOS та Android. Замовлення із сайту та замовлення до цієї дати подій не залишають.",
  "Подія purchase фіксує оформлення замовлення, навіть якщо згодом замовлення скасували. Зв’язку purchase → order_id у даних немає, як і в більшості реальних систем.",
  "Результати A/B-тестів згенеровано окремо і не звіряються з таблицею orders.",
];

const DIRT = [
  { table: "users", text: "gender: окрім F і M трапляються NULL, а також male і female. age: NULL і неправдоподібні значення (0, 120+, 999). city: NULL, зайві пробіли, нижній і верхній регістр." },
  { table: "products", text: "cost: у частини товарів NULL — собівартість не заповнена." },
  { table: "events", text: "Є точні дублі подій і перегляди (view_item) без product_id." },
  { table: "marketing_spend", text: "У каналу referral немає показів і кліків (NULL), бо це бонуси за запрошення, а не реклама." },
];

const TOY_CASES = [
  "Користувач 6 не зробив жодного замовлення, а єдине замовлення користувача 5 скасовано — для LEFT JOIN і пошуку «відсутніх» рядків.",
  "Замовлення 5 складається з двох позицій: після JOIN з order_items воно займає два рядки (вибух рядків).",
  "NULL в age, gender, city, cost, promo_code, ended_at — для трибічної логіки та COALESCE.",
  "У користувача 1 три замовлення — для LAG/LEAD, накопичувальних сум і когорт.",
  "Сесія s000002 обірвалася на оформленні замовлення — покинутий кошик.",
];

function Download_({ href, children, size }: { href: string; children: React.ReactNode; size?: number }) {
  return (
    <a
      href={href}
      download
      className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium hover:border-border-strong hover:bg-surface-2"
    >
      <Download className="size-4 text-muted" aria-hidden="true" />
      {children}
      {size !== undefined && <span className="text-xs font-normal text-muted">{formatBytes(size)}</span>}
    </a>
  );
}

export default function DatasetsPage() {
  const dictionary = getDictionary();
  const stats = getStats();
  const schema = buildSchemaModel(dictionary, stats);
  const totalRows = Object.values(stats.rows).reduce((n, v) => n + v, 0);

  return (
    <div className="mx-auto max-w-[90rem] px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Датасети ShopFlow</h1>
      <p className="mt-4 max-w-3xl text-lg text-muted">
        Усі модулі курсу працюють з однією компанією — інтернет-магазином <strong className="text-fg">ShopFlow</strong> із
        мобільним застосунком і підпискою. Ви бачите одні й ті самі дані через SQL, Pandas і Google Таблиці.
      </p>
      <p className="mt-3 max-w-3xl text-sm text-muted">
        Дані синтетичні: компанія, люди та бренди вигадані, будь-які збіги випадкові. Період — з {stats.period.from} по{" "}
        {stats.period.to}. У даних є сезонність, викиди, пропуски та «бруд» — як у реальній роботі.
      </p>

      <section className="mt-10" aria-labelledby="download">
        <h2 id="download" className="text-xl font-bold tracking-tight">
          Завантажити
        </h2>
        <div className="mt-4 flex flex-wrap gap-3">
          <Download_ href={withBase("/datasets/shopflow-csv.zip")} size={stats.bytes.zip}>
            <Archive className="size-4" aria-hidden="true" />
            Усі таблиці (ZIP)
          </Download_>
          <Download_ href={`${BASE}/schema.sql`}>
            <FileText className="size-4" aria-hidden="true" />
            schema.sql
          </Download_>
          <Download_ href={`${BASE}/toy.sql`}>
            <Database className="size-4" aria-hidden="true" />
            toy.sql
          </Download_>
        </div>

        <div className="mt-6 overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full min-w-[32rem] text-left text-sm">
            <caption className="sr-only">Таблиці датасету: кількість рядків і розмір CSV-файлу</caption>
            <thead className="border-b border-border text-xs uppercase tracking-wider text-muted">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">Таблиця</th>
                <th scope="col" className="px-4 py-3 font-semibold">Один рядок —</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Рядків</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">CSV</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {dictionary.map((t) => (
                <tr key={t.table}>
                  <th scope="row" className="px-4 py-2.5 font-mono text-[0.8125rem] font-medium">
                    <a href={`#${t.table}`} className="hover:text-brand">{t.table}</a>
                  </th>
                  <td className="px-4 py-2.5 text-muted">{t.grain}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{stats.rows[t.table].toLocaleString("uk-UA")}</td>
                  <td className="px-4 py-2.5 text-right">
                    <a href={`${BASE}/${t.table}.csv`} download className="font-medium text-brand hover:underline">
                      {formatBytes(stats.bytes[t.table])}
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t border-border text-muted">
              <tr>
                <td className="px-4 py-2.5" colSpan={2}>Разом</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{totalRows.toLocaleString("uk-UA")}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="mt-3 text-sm text-muted">
          Файли у форматі CSV (UTF-8, роздільник — кома, перший рядок — заголовки, порожнє значення — NULL). Генератор детермінований:
          запуск <code className="rounded border border-border bg-surface-2 px-1.5 py-0.5 font-mono text-xs">bun run dataset</code> завжди створює ті самі дані.
        </p>
      </section>

      <section className="mt-12" aria-labelledby="er">
        <h2 id="er" className="text-xl font-bold tracking-tight">
          Схема даних
        </h2>
        <p className="mt-2 text-muted">
          Натисніть на таблицю, щоб побачити її зв’язки та опис стовпців; схему можна переміщувати та наближати. Таблиця marketing_spend не пов’язана зовнішнім ключем: з користувачами її з’єднує текстове поле каналу залучення (пунктир).
        </p>
        <div className="mt-4">
          <InteractiveSchema tables={schema.tables} relations={schema.relations} />
        </div>
      </section>

      <section className="mt-12" aria-labelledby="notes">
        <h2 id="notes" className="text-xl font-bold tracking-tight">
          Що потрібно знати про дані
        </h2>
        <ul className="mt-4 space-y-2.5 text-[0.9375rem]">
          {QUIRKS.map((q) => (
            <li key={q} className="flex gap-3">
              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand" aria-hidden="true" />
              {q}
            </li>
          ))}
        </ul>
        <h3 className="mt-8 text-base font-semibold">Навмисний «бруд» для уроків очищення</h3>
        <dl className="mt-3 divide-y divide-border rounded-xl border border-border bg-surface">
          {DIRT.map((d) => (
            <div key={d.table} className="px-4 py-3 sm:flex sm:gap-4">
              <dt className="w-40 shrink-0 font-mono text-[0.8125rem] font-medium">{d.table}</dt>
              <dd className="mt-1 text-sm text-muted sm:mt-0">{d.text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-12" aria-labelledby="dictionary">
        <h2 id="dictionary" className="text-xl font-bold tracking-tight">
          Словник даних
        </h2>
        <div className="mt-6 space-y-10">
          {dictionary.map((t) => (
            <article key={t.table} id={t.table} className="scroll-mt-24">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h3 className="text-lg font-semibold">
                  <span className="font-mono">{t.table}</span>
                  <span className="ml-3 text-base font-normal text-muted">{t.title}</span>
                </h3>
                <a href={`${BASE}/${t.table}.csv`} download className="text-sm font-medium text-brand hover:underline">
                  {t.table}.csv · {formatBytes(stats.bytes[t.table])}
                </a>
              </div>
              <p className="mt-1.5 text-[0.9375rem] text-muted">{t.description}</p>
              <p className="mt-1 text-sm">
                <span className="text-muted">Один рядок — </span>
                {t.grain}.
              </p>
              <div className="mt-3 overflow-x-auto rounded-xl border border-border bg-surface">
                <table className="w-full min-w-[34rem] text-left text-sm">
                  <caption className="sr-only">Стовпці таблиці {t.table}</caption>
                  <thead className="border-b border-border text-xs uppercase tracking-wider text-muted">
                    <tr>
                      <th scope="col" className="px-4 py-2.5 font-semibold">Стовпець</th>
                      <th scope="col" className="px-4 py-2.5 font-semibold">Тип</th>
                      <th scope="col" className="px-4 py-2.5 font-semibold">Опис</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {t.columns.map((c) => (
                      <tr key={c.name}>
                        <th scope="row" className="px-4 py-2 align-top font-mono text-[0.8125rem] font-medium">{c.name}</th>
                        <td className="whitespace-nowrap px-4 py-2 align-top font-mono text-xs text-muted">{c.type}</td>
                        <td className="px-4 py-2 text-muted">{c.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-12" aria-labelledby="toy">
        <h2 id="toy" className="text-xl font-bold tracking-tight">
          Toy-база для наочних прикладів
        </h2>
        <p className="mt-2 max-w-3xl text-muted">
          Та сама схема, але по 5–10 рядків у кожній таблиці: результат будь-якого запиту вміщується на екран, і можна простежити
          кожен рядок. На ній побудовано візуалізації JOIN, GROUP BY і віконних функцій. Дані підібрано під типові ситуації:
        </p>
        <ul className="mt-4 space-y-2.5 text-[0.9375rem]">
          {TOY_CASES.map((c) => (
            <li key={c} className="flex gap-3">
              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand" aria-hidden="true" />
              {c}
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-12" aria-labelledby="usage">
        <h2 id="usage" className="text-xl font-bold tracking-tight">
          Як завантажити дані до себе
        </h2>
        <p className="mt-2 max-w-3xl text-muted">
          У пісочницях платформи дані підключаються автоматично (вони з’являться на наступних фазах). Щоб працювати
          локально, завантажте архів і розпакуйте його в одну папку.
        </p>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div>
            <h3 className="mb-2 text-sm font-semibold">PostgreSQL (psql)</h3>
            <pre className="overflow-x-auto rounded-xl border border-border bg-surface-2 p-4 font-mono text-[0.8125rem] leading-relaxed">{`\\i schema.sql
\\copy users FROM 'users.csv' WITH (FORMAT csv, HEADER true)
\\copy products FROM 'products.csv' WITH (FORMAT csv, HEADER true)
\\copy orders FROM 'orders.csv' WITH (FORMAT csv, HEADER true)
-- … решта таблиць у такому порядку:
-- order_items, events, subscriptions,
-- marketing_spend, ab_test_results, employees`}</pre>
          </div>
          <div>
            <h3 className="mb-2 text-sm font-semibold">Python (Pandas)</h3>
            <pre className="overflow-x-auto rounded-xl border border-border bg-surface-2 p-4 font-mono text-[0.8125rem] leading-relaxed">{`import pandas as pd

users = pd.read_csv("users.csv", parse_dates=["registered_at"])
orders = pd.read_csv("orders.csv", parse_dates=["ordered_at"])
events = pd.read_csv("events.csv", parse_dates=["event_ts"])`}</pre>
          </div>
        </div>
        <p className="mt-4 text-sm text-muted">
          Google Таблиці відкривають CSV напряму. Завантажуйте таблиці цілком і зв’язуйте їх за ключами зі схеми вище.
        </p>
      </section>
    </div>
  );
}

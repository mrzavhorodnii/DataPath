import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Database, Shapes, Table2, Terminal } from "lucide-react";

export const metadata: Metadata = {
  title: "Пісочниці",
  description: "Вільні пісочниці PostgreSQL, Python і формул Google Таблиць прямо в браузері.",
};

const ITEMS = [
  {
    href: "/playground/sql",
    title: "SQL",
    text: "Справжній PostgreSQL у браузері (PGlite). Повний датасет ShopFlow, toy-база і режим, де можна змінювати дані.",
    Icon: Database,
    module: "sql",
  },
  {
    href: "/playground/python",
    title: "Python і Pandas",
    text: "Python, NumPy, Pandas і Matplotlib через Pyodide. Таблиці ShopFlow вже завантажені як DataFrame.",
    Icon: Terminal,
    module: "pandas",
  },
  {
    href: "/playground/sheets",
    title: "Google Таблиці",
    text: "Приклади з перерахунком формул і банк завдань Google Таблиць з автоперевіркою.",
    Icon: Table2,
    module: "sheets",
  },
  {
    href: "/playground/visualizers",
    title: "Візуалізатори SQL",
    text: "JOIN, порядок виконання, GROUP BY, віконні функції, план EXPLAIN і логіка NULL — анімації на одній сторінці.",
    Icon: Shapes,
    module: "sql",
  },
] as const;

export default function PlaygroundIndex() {
  return (
    <div className="mx-auto max-w-[90rem] px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Пісочниці</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">Усе виконується у вашому браузері: нічого не потрібно встановлювати, а дані нікуди не надсилаються.</p>
      <ul className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {ITEMS.map(({ href, title, text, Icon, module }) => (
          <li key={href} data-module={module}>
            <Link href={href} className="group flex h-full flex-col rounded-xl border border-border bg-surface p-5 hover:border-accent-border">
              <span className="flex size-10 items-center justify-center rounded-lg bg-accent-soft text-accent">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <span className="mt-4 text-lg font-semibold group-hover:text-accent">{title}</span>
              <span className="mt-1.5 flex-1 text-sm text-muted">{text}</span>
              <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-accent">
                Відкрити <ArrowRight className="size-4" aria-hidden="true" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

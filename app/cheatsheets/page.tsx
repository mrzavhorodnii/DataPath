import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CHEATSHEETS } from "@/lib/cheatsheets";
import { getModule } from "@/lib/modules";

export const metadata: Metadata = {
  title: "Шпаргалки",
  description: "Друковані шпаргалки на аркуші A4 з SQL, Pandas, Google Таблиць, статистики та метрик.",
};

export default function CheatsheetsPage() {
  return (
    <div className="mx-auto max-w-[90rem] px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Шпаргалки</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">
        Одна сторінка на тему: синтаксис, формули та пастки. Відкрийте шпаргалку і натисніть «Друк / зберегти в PDF»: сторінка
        свердена під аркуш A4.
      </p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {CHEATSHEETS.map((s) => {
          const mod = getModule(s.module);
          const count = s.sections.reduce((n, sec) => n + (sec.rows?.length ?? 0), 0);
          return (
            <li key={s.slug} data-module={s.module}>
              <Link
                href={`/cheatsheets/${s.slug}`}
                className="group flex h-full flex-col rounded-xl border border-border bg-surface p-5 transition-colors hover:border-accent"
              >
                <span className="text-xs font-semibold uppercase tracking-wider text-accent">{mod?.title ?? s.module}</span>
                <span className="mt-1 text-xl font-bold">{s.title}</span>
                <span className="mt-2 flex-1 text-sm text-muted">{s.subtitle}</span>
                <span className="mt-4 flex items-center justify-between text-sm text-muted">
                  <span>
                    {s.sections.length} розділів · {count} рядків
                  </span>
                  <ArrowRight className="size-4 text-accent transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

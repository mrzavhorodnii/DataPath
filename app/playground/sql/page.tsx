import type { Metadata } from "next";
import Link from "next/link";
import { ExerciseTrainer } from "@/components/mdx/lazy";
import { SqlPlayground } from "@/components/sandbox/Playgrounds";

export const metadata: Metadata = {
  title: "SQL-пісочниця",
  description: "Справжній PostgreSQL у браузері: повний датасет ShopFlow, toy-база та режим змін.",
};

export default function SqlPlaygroundPage() {
  return (
    <div data-module="sql" className="mx-auto max-w-[90rem] px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">SQL-пісочниця</h1>
      <p className="mt-3 text-lg text-muted">
        Справжній PostgreSQL 16 у вашому браузері. Виберіть приклад або напишіть свій запит. Опис таблиць — на сторінці{" "}
        <Link href="/datasets" className="font-medium text-fg underline underline-offset-2 hover:text-accent">
          датасетів
        </Link>
        .
      </p>
      <p className="mt-2 text-sm text-muted">
        Перший запит до таблиці завантажує її дані (найбільша, events, — близько 17 МБ). Таблиці завантажуються в міру згадування в запиті. Довгий запит можна зупинити кнопкою.
      </p>
      <div className="mt-8">
        <SqlPlayground />
      </div>

      <h2 className="mt-14 text-2xl font-bold tracking-tight">Тренажер</h2>
      <p className="mt-2 text-muted">Банк завдань на даних ShopFlow: від простих вибірок до віконних функцій, оптимізації та питань зі співбесід. Розв’яжіть завдання і натисніть «Перевірити»: результат порівнюється з еталоном, підказки відкриваються покроково.</p>
      <ExerciseTrainer kind="sql" />
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { ExerciseTrainer } from "@/components/mdx/lazy";
import { SheetsPlayground } from "@/components/sandbox/Playgrounds";

export const metadata: Metadata = {
  title: "Тренажер формул Google Таблиць",
  description: "Робоча сітка, приклади формул і завдання Google Sheets з автоперевіркою.",
};

export default function SheetsPlaygroundPage() {
  return (
    <div data-module="sheets" className="mx-auto max-w-[90rem] px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Тренажер формул Google Таблиць</h1>
      <p className="mt-3 text-lg text-muted">
        Змінюйте значення та формули на навчальному аркуші. Результат перераховується одразу.
      </p>
      <p className="mt-2 max-w-3xl text-sm text-muted">
        У тренажері використовуються формули в англійському записі. QUERY, ARRAYFORMULA, IMPORTRANGE, REGEX-функції, спільний доступ і Apps Script відпрацьовуються на навчальних даних у Google Таблицях.
        {" "}<Link href="/sheets" className="font-medium text-accent hover:underline">Програма курсу</Link>
      </p>
      <div className="mt-8">
        <SheetsPlayground />
      </div>
      <h2 className="mt-14 text-2xl font-bold tracking-tight">Завдання з автоперевіркою</h2>
      <ExerciseTrainer kind="sheets" />
    </div>
  );
}

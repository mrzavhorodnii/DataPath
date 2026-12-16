import type { Metadata } from "next";
import { ExerciseTrainer } from "@/components/mdx/lazy";
import { PythonPlayground } from "@/components/sandbox/Playgrounds";

export const metadata: Metadata = {
  title: "Python-пісочниця",
  description: "Python, NumPy, Pandas і Matplotlib у браузері. Таблиці ShopFlow вже завантажено.",
};

export default function PythonPlaygroundPage() {
  return (
    <div data-module="pandas" className="mx-auto max-w-[90rem] px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Python-пісочниця</h1>
      <p className="mt-3 text-lg text-muted">
        Python працює прямо в браузері через Pyodide. Результат останнього виразу виводиться автоматично, як у Jupyter, а графіки Matplotlib показуються картинкою.
      </p>
      <p className="mt-2 text-sm text-muted">
        Перший запуск завантажує інтерпретатор (близько 10 МБ), а під час використання Pandas — ще й пакети; далі все береться з кешу браузера. Потрібен доступ до інтернету (CDN jsDelivr).
      </p>
      <div className="mt-8">
        <PythonPlayground />
      </div>

      <h2 className="mt-14 text-2xl font-bold tracking-tight">Тренажер</h2>
      <p className="mt-2 text-muted">Завдання з Python, NumPy і Pandas: від основ мови до кейсів із когортами та A/B-тестами. Відповідь зберігається у змінну <code className="rounded border border-border bg-surface-2 px-1.5 py-0.5 font-mono text-xs">result</code> і порівнюється з еталоном.</p>
      <ExerciseTrainer kind="python" />
    </div>
  );
}

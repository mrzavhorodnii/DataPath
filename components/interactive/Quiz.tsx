"use client";

import { useId, useState } from "react";
import { Check, RotateCcw, X } from "lucide-react";
import { InlineText } from "./InlineText";
import { useLessonId } from "@/components/lesson/LessonContext";
import { useProgress } from "@/lib/progress/store";
import { cn, plural } from "@/lib/utils";

export interface QuizQuestion {
  question: string;
  options: string[];
  /** Індекс правильного варіанта або масив індексів, якщо правильних кілька. */
  answer: number | number[];
  explanation: string;
}

interface QuizProps {
  /** Унікальний у межах уроку. */
  id: string;
  questions: QuizQuestion[];
}

const asSet = (answer: number | number[]) => new Set(Array.isArray(answer) ? answer : [answer]);

function isCorrect(q: QuizQuestion, selected: Set<number>) {
  const right = asSet(q.answer);
  return right.size === selected.size && [...right].every((i) => selected.has(i));
}

function validate(questions: QuizQuestion[]): string | null {
  if (!questions.length) return "у квізі немає питань";
  for (const [n, q] of questions.entries()) {
    if (q.options.length < 2) return `у питанні ${n + 1} менше двох варіантів`;
    for (const i of asSet(q.answer)) {
      if (!Number.isInteger(i) || i < 0 || i >= q.options.length) return `у питанні ${n + 1} відповідь поза діапазоном варіантів`;
    }
  }
  return null;
}

export function Quiz({ id, questions }: QuizProps) {
  const lessonId = useLessonId();
  const recordQuiz = useProgress((s) => s.recordQuiz);
  const best = useProgress((s) => s.quizzes[lessonId ? `${lessonId}#${id}` : id]?.best);
  const uid = useId();

  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [checked, setChecked] = useState(false);
  const [results, setResults] = useState<boolean[]>([]);
  const [finished, setFinished] = useState(false);

  const problem = validate(questions);
  if (problem) {
    return (
      <p className="not-prose my-6 rounded-lg border border-red-500/40 bg-red-500/10 p-4 text-sm">
        Помилка в квізі «{id}»: {problem}.
      </p>
    );
  }

  const q = questions[index];
  const multi = Array.isArray(q.answer);
  const right = asSet(q.answer);
  const isLast = index === questions.length - 1;
  const correctCount = results.filter(Boolean).length;

  const toggle = (i: number) => {
    if (checked) return;
    setSelected((prev) => {
      if (!multi) return new Set([i]);
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  const check = () => {
    const ok = isCorrect(q, selected);
    setResults((r) => [...r, ok]);
    setChecked(true);
  };

  const next = () => {
    if (isLast) {
      recordQuiz(lessonId ? `${lessonId}#${id}` : id, lessonId, results.filter(Boolean).length, questions.length);
      setFinished(true);
      return;
    }
    setIndex((i) => i + 1);
    setSelected(new Set());
    setChecked(false);
  };

  const restart = () => {
    setIndex(0);
    setSelected(new Set());
    setChecked(false);
    setResults([]);
    setFinished(false);
  };

  if (finished) {
    const perfect = correctCount === questions.length;
    return (
      <section className="animate-pop not-prose my-8 rounded-xl border border-border bg-surface p-5 sm:p-6" aria-label="Результат квізу">
        <p className="text-sm font-medium text-muted">Результат</p>
        <p className="mt-1 text-2xl font-semibold">
          {correctCount} з {questions.length}
          <span className="ml-2 text-base font-normal text-muted">
            {perfect ? "— чудово!" : correctCount >= questions.length / 2 ? "— добре, але є що повторити" : "— варто перечитати урок"}
          </span>
        </p>
        <ul className="mt-4 space-y-2 text-sm">
          {questions.map((qq, i) => (
            <li key={i} className="flex items-start gap-2">
              {results[i] ? (
                <Check className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-label="вірно" />
              ) : (
                <X className="mt-0.5 size-4 shrink-0 text-red-600 dark:text-red-400" aria-label="невірно" />
              )}
              <span>
                <InlineText text={qq.question} />
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-muted">
          Найкращий результат: {Math.max(best ?? 0, correctCount)} з {questions.length}
        </p>
        <button
          type="button"
          onClick={restart}
          className="mt-4 inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-surface-2"
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          Пройти ще раз
        </button>
      </section>
    );
  }

  const legendId = `${uid}-legend`;
  return (
    <section className="reveal not-prose my-8 rounded-xl border border-border bg-surface p-5 sm:p-6" aria-label="Міні-квіз">
      <div className="mb-4 flex items-center justify-between text-xs font-medium text-muted">
        <span>
          Питання {index + 1} з {questions.length}
        </span>
        {best !== undefined && <span>Найкращий результат: {best} з {questions.length}</span>}
      </div>
      <div className="mb-4 h-1 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
        <div className="h-full bg-accent transition-all" style={{ width: `${((index + (checked ? 1 : 0)) / questions.length) * 100}%` }} />
      </div>

      <fieldset aria-labelledby={legendId}>
        <legend id={legendId} className="mb-1 text-base font-semibold leading-snug">
          <InlineText text={q.question} />
        </legend>
        {multi && <p className="mb-3 text-sm text-muted">Оберіть усі правильні варіанти.</p>}
        <div className={cn("space-y-2", !multi && "mt-3")}>
          {q.options.map((opt, i) => {
            const isSelected = selected.has(i);
            const showRight = checked && right.has(i);
            const showWrong = checked && isSelected && !right.has(i);
            return (
              <label
                key={i}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 text-[0.9375rem] transition-colors",
                  !checked && "hover:bg-surface-2",
                  !checked && isSelected && "border-accent bg-accent-soft",
                  !checked && !isSelected && "border-border",
                  checked && "cursor-default",
                  showRight && "border-emerald-500/60 bg-emerald-500/10",
                  showWrong && "border-red-500/60 bg-red-500/10",
                  checked && !showRight && !showWrong && "border-border opacity-70",
                )}
              >
                <input
                  type={multi ? "checkbox" : "radio"}
                  name={`${uid}-${index}`}
                  checked={isSelected}
                  onChange={() => toggle(i)}
                  disabled={checked}
                  className="mt-1 size-4 shrink-0 accent-[var(--accent)]"
                />
                <span className="flex-1">
                  <InlineText text={opt} />
                </span>
                {showRight && <Check className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-label="правильний варіант" />}
                {showWrong && <X className="mt-0.5 size-4 shrink-0 text-red-600 dark:text-red-400" aria-label="неправильний варіант" />}
              </label>
            );
          })}
        </div>
      </fieldset>

      {checked && (
        <div role="status" className="mt-4 rounded-lg bg-surface-2 p-4 text-sm leading-relaxed">
          <p className="mb-1 font-semibold">{results[results.length - 1] ? "Вірно!" : "Не зовсім."}</p>
          <InlineText text={q.explanation} />
        </div>
      )}

      <div className="mt-5 flex items-center justify-between gap-3">
        <span className="text-xs text-muted">
          {results.length > 0 && `${correctCount} ${plural(correctCount, ["правильна", "правильні", "правильних"])} з ${results.length}`}
        </span>
        {checked ? (
          <button
            type="button"
            onClick={next}
            className="rounded-lg bg-accent px-5 py-2 text-sm font-semibold text-bg hover:opacity-90"
          >
            {isLast ? "Показати результат" : "Далі"}
          </button>
        ) : (
          <button
            type="button"
            onClick={check}
            disabled={selected.size === 0}
            className="rounded-lg bg-accent px-5 py-2 text-sm font-semibold text-bg hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Перевірити
          </button>
        )}
      </div>
    </section>
  );
}

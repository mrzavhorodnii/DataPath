"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Check, Layers, RotateCcw, X } from "lucide-react";
import { InlineText } from "./InlineText";
import { useLessonId } from "@/components/lesson/LessonContext";
import { LEITNER_DAYS, useHydrated, useProgress } from "@/lib/progress/store";
import { cn, plural } from "@/lib/utils";

export interface Flashcard {
  front: string;
  back: string;
  /** Стабільний id картки. Якщо не задано — використовується порядковий номер. */
  id?: string;
}

interface FlashcardsProps {
  /** Унікальний у межах уроку. */
  id: string;
  cards: Flashcard[];
}

const DAY = 86_400_000;

function formatWait(ms: number) {
  const days = Math.ceil(ms / DAY);
  if (days <= 0) return "незабаром";
  return `через ${days} ${plural(days, ["день", "дні", "днів"])}`;
}

/** Картки з інтервальним повторенням за системою Лейтнера (5 коробок: 1, 2, 4, 8, 16 днів). */
export function Flashcards({ id, cards }: FlashcardsProps) {
  const lessonId = useLessonId();
  const hydrated = useHydrated();
  const stored = useProgress((s) => s.cards);
  const reviewCard = useProgress((s) => s.reviewCard);

  const deck = lessonId ? `${lessonId}#${id}` : id;
  const keys = useMemo(() => cards.map((c, i) => `${deck}:${c.id ?? i}`), [cards, deck]);

  // «Сесія» — черга карток, яку ми розбираємо. Збирається один раз після гідратації.
  const [queue, setQueue] = useState<number[] | null>(null);
  const [done, setDone] = useState(0);

  useEffect(() => {
    if (!hydrated || queue) return;
    const now = Date.now();
    setQueue(cards.map((_, i) => i).filter((i) => (stored[keys[i]]?.due ?? 0) <= now));
  }, [hydrated, queue, cards, keys, stored]);

  const restartAll = () => {
    setQueue(cards.map((_, i) => i));
    setDone(0);
  };

  const answer = (known: boolean) => {
    if (!queue?.length) return;
    const [current, ...rest] = queue;
    reviewCard(keys[current], known);
    // Не згадали — картка повернеться в кінець черги в цій самій сесії.
    setQueue(known ? rest : [...rest, current]);
    if (known) setDone((d) => d + 1);
  };

  if (!hydrated || !queue) {
    return (
      <div className="not-prose my-8 h-56 animate-pulse rounded-xl border border-border bg-surface" aria-busy="true" aria-label="Завантажую картки" />
    );
  }

  const current = queue[0];

  if (current === undefined) {
    const nextDue = Math.min(...keys.map((k) => stored[k]?.due ?? Infinity));
    return (
      <section className="not-prose my-8 rounded-xl border border-border bg-surface p-6 text-center" aria-label="Картки">
        <Layers className="mx-auto size-6 text-accent" aria-hidden="true" />
        <p className="mt-3 font-semibold">На сьогодні все повторено</p>
        <p className="mt-1 text-sm text-muted">
          {Number.isFinite(nextDue) ? `Наступне повторення — ${formatWait(nextDue - Date.now())}.` : "Картки пройдено."}
        </p>
        <button
          type="button"
          onClick={restartAll}
          className="mt-4 inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-surface-2"
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          Повторити всі картки
        </button>
      </section>
    );
  }

  const card = cards[current];
  return <CardReview card={card} box={stored[keys[current]]?.box ?? 0} status={`Залишилось: ${queue.length} · повторено: ${done}`} onAnswer={answer} />;
}

interface CardReviewProps {
  card: Flashcard;
  /** Коробка Лейтнера картки: 0 — ще не повторювалась. */
  box: number;
  /** Рядок над карткою: скільки залишилось і скільки повторено. */
  status: string;
  /** Підпис під карткою, наприклад посилання на урок. */
  footer?: ReactNode;
  onAnswer: (known: boolean) => void;
}

/** Одна картка: питання, переворот за натисканням і відповідь «пам’ятаю / не пам’ятаю». Спільна для уроків і черги повторення. */
export function CardReview({ card, box, status, footer, onAnswer }: CardReviewProps) {
  const [flipped, setFlipped] = useState(false);
  const answer = (known: boolean) => {
    setFlipped(false);
    onAnswer(known);
  };

  return (
    <section className="not-prose my-8" aria-label="Картки для повторення">
      <div className="mb-2 flex items-center justify-between text-xs font-medium text-muted">
        <span>{status}</span>
        <span title="Коробка Лейтнера: чим вища, тим рідше повторення">
          Коробка {box || "—"} з {LEITNER_DAYS.length}
        </span>
      </div>

      <button
        type="button"
        onClick={() => setFlipped((f) => !f)}
        aria-pressed={flipped}
        className={cn(
          "flex min-h-48 w-full flex-col items-center justify-center rounded-xl border px-6 py-8 text-center transition-colors",
          flipped ? "border-accent-border bg-accent-soft" : "border-border bg-surface hover:bg-surface-2",
        )}
      >
        <span className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">
          {flipped ? "Відповідь" : "Питання"}
        </span>
        <span className="text-lg font-medium leading-snug">
          <InlineText text={flipped ? card.back : card.front} />
        </span>
        {!flipped && <span className="mt-4 text-xs text-muted">Натисніть, щоб перевернути</span>}
      </button>

      <div className={cn("mt-3 grid grid-cols-2 gap-3 transition-opacity", !flipped && "pointer-events-none opacity-40")}>
        <button
          type="button"
          onClick={() => answer(false)}
          disabled={!flipped}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-sm font-medium text-red-800 hover:bg-red-500/20 dark:text-red-300"
        >
          <X className="size-4" aria-hidden="true" />
          Не пам’ятаю
        </button>
        <button
          type="button"
          onClick={() => answer(true)}
          disabled={!flipped}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-sm font-medium text-emerald-800 hover:bg-emerald-500/20 dark:text-emerald-300"
        >
          <Check className="size-4" aria-hidden="true" />
          Пам’ятаю
        </button>
      </div>
      {footer && <div className="mt-2 text-xs text-muted">{footer}</div>}
    </section>
  );
}

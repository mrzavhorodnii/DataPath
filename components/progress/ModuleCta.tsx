"use client";

import Link from "next/link";
import { ArrowRight, PartyPopper, RotateCcw } from "lucide-react";
import { useHydrated, useProgress } from "@/lib/progress/store";

export interface CtaLesson {
  id: string;
  href: string;
  title: string;
}

/** «Почати модуль» / «Продовжити»: веде до уроку, наступного за останнім пройденим у цьому модулі. */
export function ModuleCta({ lessons }: { lessons: CtaLesson[] }) {
  const hydrated = useHydrated();
  const completed = useProgress((s) => s.completed);

  const base = "inline-flex items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold";
  const doneIds = hydrated ? lessons.filter((l) => completed[l.id]) : [];

  if (!doneIds.length) {
    return (
      <Link href={lessons[0].href} className={`${base} bg-accent text-bg hover:opacity-90`}>
        Почати модуль
        <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    );
  }

  if (doneIds.length === lessons.length) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <span className="inline-flex items-center gap-2 text-sm font-semibold text-accent">
          <PartyPopper className="size-4" aria-hidden="true" />
          Модуль пройдено
        </span>
        <Link href={lessons[0].href} className={`${base} border border-border hover:bg-surface-2`}>
          <RotateCcw className="size-4" aria-hidden="true" />
          Повторити з початку
        </Link>
      </div>
    );
  }

  // Останній за часом пройдений урок → найближчий непройдений після нього (інакше перший непройдений).
  const last = doneIds.reduce((a, b) => (completed[b.id] > completed[a.id] ? b : a));
  const lastIndex = lessons.findIndex((l) => l.id === last.id);
  const next = lessons.slice(lastIndex + 1).find((l) => !completed[l.id]) ?? lessons.find((l) => !completed[l.id])!;

  return (
    <Link href={next.href} className={`${base} bg-accent text-bg hover:opacity-90`}>
      <span className="flex flex-col items-start leading-tight">
        <span className="inline-flex items-center gap-2">
          Продовжити
          <ArrowRight className="size-4" aria-hidden="true" />
        </span>
        <span className="max-w-[18rem] truncate text-xs font-normal opacity-80">{next.title}</span>
      </span>
    </Link>
  );
}

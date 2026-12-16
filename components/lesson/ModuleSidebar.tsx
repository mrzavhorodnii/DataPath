"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Check, ChevronRight } from "lucide-react";
import { useHydrated, useProgress } from "@/lib/progress/store";
import { cn } from "@/lib/utils";

export interface SidebarSection {
  title: string;
  lessons: { id: string; title: string; href: string; minutes: number }[];
}

interface ModuleSidebarProps {
  moduleTitle: string;
  moduleHref: string;
  sections: SidebarSection[];
}

/** «1.5 Об’єднання таблиць» → номер «1.5» і назва окремо: номер приглушений, назва читається звичайним регістром. */
const sectionNumber = (title: string) => /^(\d+(?:\.\d+)*)\s/.exec(title)?.[1] ?? "";
const sectionName = (title: string) => title.replace(/^\d+(?:\.\d+)*\s+/, "");

export function ModuleSidebar({ moduleTitle, moduleHref, sections }: ModuleSidebarProps) {
  const pathname = usePathname();
  const hydrated = useHydrated();
  const completed = useProgress((s) => s.completed);

  const isActive = (href: string) => pathname === href || pathname === `${href}/`;
  const activeSection = sections.find((sec) => sec.lessons.some((l) => isActive(l.href)))?.title;
  // Ручні розгортання та згортання; при переході до іншого уроку лишається розгорнутим тільки його розділ.
  const [manual, setManual] = useState<Record<string, boolean>>({});
  useEffect(() => setManual({}), [pathname]);

  const all = sections.flatMap((s) => s.lessons);
  const total = all.length;
  const done = hydrated ? all.filter((l) => completed[l.id]).length : 0;

  return (
    <nav aria-label={`Уроки модуля «${moduleTitle}»`} className="text-sm">
      <Link href={moduleHref} className="block text-base font-semibold tracking-tight hover:text-accent">
        {moduleTitle}
      </Link>
      <div className="mt-3 flex items-center gap-3">
        <div
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2"
          role="progressbar"
          aria-label="Пройдено уроків"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={done}
        >
          <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
        </div>
        <span className="text-xs tabular-nums text-muted">
          {done}/{total}
        </span>
      </div>
      <div className="mt-5 space-y-1">
        {sections.map((section, index) => {
          const open = manual[section.title] ?? section.title === activeSection;
          const sectionDone = hydrated ? section.lessons.filter((l) => completed[l.id]).length : 0;
          const listId = `sidebar-section-${index}`;
          return (
            <div key={section.title}>
              <button
                type="button"
                aria-expanded={open}
                aria-controls={listId}
                onClick={() => setManual((m) => ({ ...m, [section.title]: !open }))}
                className="flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left hover:bg-surface-2"
              >
                <ChevronRight className={cn("size-3.5 shrink-0 text-muted transition-transform", open && "rotate-90")} aria-hidden="true" />
                <span className="flex-1 text-[0.8125rem] font-semibold leading-snug text-fg/85">
                  {sectionNumber(section.title) && <span className="mr-1.5 font-medium tabular-nums text-muted">{sectionNumber(section.title)}</span>}
                  {sectionName(section.title)}
                </span>
                <span className="text-xs tabular-nums text-muted">
                  {sectionDone}/{section.lessons.length}
                </span>
              </button>
              <ul id={listId} hidden={!open} className="mt-0.5 space-y-0.5 pb-2">
                {section.lessons.map((lesson) => {
                  const active = isActive(lesson.href);
                  const isDone = hydrated && Boolean(completed[lesson.id]);
                  return (
                    <li key={lesson.id}>
                      <Link
                        href={lesson.href}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "flex items-start gap-2.5 rounded-md px-2 py-1.5 leading-snug",
                          active ? "bg-accent-soft font-medium text-accent" : "text-fg/80 hover:bg-surface-2 hover:text-fg",
                        )}
                      >
                        <span
                          className={cn(
                            "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border",
                            isDone ? "border-accent bg-accent text-bg" : "border-border-strong",
                          )}
                          aria-hidden="true"
                        >
                          {isDone && <Check className="size-3" strokeWidth={3} />}
                        </span>
                        <span className="flex-1">
                          {lesson.title}
                          {isDone && <span className="sr-only"> (пройдено)</span>}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </nav>
  );
}

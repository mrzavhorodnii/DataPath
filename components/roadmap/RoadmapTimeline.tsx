"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, Clock, Lock, Rocket } from "lucide-react";
import { ModuleCta } from "@/components/progress/ModuleCta";
import { CompletionMark } from "@/components/progress/ProgressWidgets";
import { useHydrated, useProgress } from "@/lib/progress/store";
import { getModule, STAGES } from "@/lib/modules";
import { cn, formatMinutes, plural } from "@/lib/utils";

export interface RoadmapLesson {
  id: string;
  title: string;
  href: string;
  minutes: number;
}
export interface RoadmapSection {
  title: string;
  lessons: RoadmapLesson[];
}
export interface RoadmapModule {
  slug: string;
  number: number;
  title: string;
  description: string;
  outcomes: string[];
  requires: string[];
  phase: number;
  stage: number;
  sections: RoadmapSection[];
}

type Filter = "all" | "progress" | "new" | "done";
type Status = "soon" | "new" | "progress" | "done";

/** Модулі за етапами дорожньої карти; всередині етапу — за номером модуля. */
function stagesOf(modules: RoadmapModule[]) {
  const rows: RoadmapModule[][] = STAGES.map(() => []);
  for (const m of [...modules].sort((a, b) => a.number - b.number)) (rows[m.stage] ??= []).push(m);
  return rows;
}

const STATUS_LABEL: Record<Status, string> = { soon: "Незабаром", new: "Не розпочато", progress: "У процесі", done: "Пройдено" };

function ModuleCard({
  m,
  open,
  toggle,
  status,
  done,
  total,
  minutes,
}: {
  m: RoadmapModule;
  open: boolean;
  toggle: () => void;
  status: Status;
  done: number;
  total: number;
  minutes: number;
}) {
  const [openSections, setOpenSections] = useState<Set<string>>(new Set());
  const pct = total ? Math.round((done / total) * 100) : 0;
  const completed = useProgress((s) => s.completed);
  const hydrated = useHydrated();
  const lessons = m.sections.flatMap((s) => s.lessons);

  const toggleSection = (title: string) =>
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (next.has(title)) next.delete(title);
      else next.add(title);
      return next;
    });

  return (
    <article id={m.slug} data-module={m.slug} className="scroll-mt-24 overflow-hidden rounded-2xl border border-border bg-surface transition-shadow hover:shadow-md">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls={`${m.slug}-panel`}
        className="flex w-full items-start gap-4 p-5 text-left"
      >
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-lg font-bold text-accent" aria-hidden="true">
          {m.number}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-lg font-semibold">{m.title}</span>
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-xs font-medium",
                status === "done" && "bg-accent text-bg",
                status === "progress" && "bg-accent-soft text-accent",
                status === "new" && "bg-surface-2 text-muted",
                status === "soon" && "border border-dashed border-border-strong text-muted",
              )}
            >
              {STATUS_LABEL[status]}
              {status === "progress" && ` · ${pct}%`}
            </span>
          </span>
          <span className="mt-1 block text-sm text-muted">{m.description}</span>
          <span className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
            {total > 0 ? (
              <>
                <span>
                  {total} {plural(total, ["урок", "уроки", "уроків"])}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="size-3.5" aria-hidden="true" />
                  {formatMinutes(minutes)}
                </span>
                <span className="flex min-w-[8rem] flex-1 items-center gap-2 sm:max-w-xs">
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-label={`Прогрес за модулем «${m.title}»`} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
                    <span className="block h-full rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} />
                  </span>
                  <span className="tabular-nums">
                    {done}/{total}
                  </span>
                </span>
              </>
            ) : (
              <span className="inline-flex items-center gap-1">
                <Lock className="size-3.5" aria-hidden="true" />
                Уроки з’являться на фазі розробки {m.phase}
              </span>
            )}
            {m.requires.length > 0 && (
              <span>
                Спершу:{" "}
                {m.requires.map((r, i) => (
                  <span key={r}>
                    {i > 0 && ", "}
                    <span className="font-medium text-fg">{getModule(r)?.title}</span>
                  </span>
                ))}
              </span>
            )}
          </span>
        </span>
        <ChevronDown className={cn("mt-1 size-5 shrink-0 text-muted transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>

      {open && (
        <div id={`${m.slug}-panel`} className="border-t border-border bg-bg/40 p-5">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Чому ви навчитесь</h3>
              <ul className="mt-3 space-y-2 text-sm">
                {m.outcomes.map((o) => (
                  <li key={o} className="flex gap-2.5">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                    {o}
                  </li>
                ))}
              </ul>
              {lessons.length > 0 && (
                <div className="mt-5 flex flex-col items-start gap-2">
                  <ModuleCta lessons={lessons.map((l) => ({ id: l.id, href: l.href, title: l.title }))} />
                  <Link href={`/${m.slug}`} className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">
                    Сторінка модуля
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>
              )}
            </div>

            <div>
              {m.sections.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border-strong p-4 text-sm text-muted">
                  Модуль ще в розробці. Поки можна пройти попередні модулі — вони відкриють доступ до цього.
                </p>
              ) : (
                <>
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Програма</h3>
                    <button
                      type="button"
                      className="text-xs font-medium text-accent hover:underline"
                      onClick={() => setOpenSections(openSections.size === m.sections.length ? new Set() : new Set(m.sections.map((s) => s.title)))}
                    >
                      {openSections.size === m.sections.length ? "Згорнути розділи" : "Розгорнути розділи"}
                    </button>
                  </div>
                  <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
                    {m.sections.map((s) => {
                      const isOpen = openSections.has(s.title);
                      const sectionDone = hydrated ? s.lessons.filter((l) => completed[l.id]).length : 0;
                      return (
                        <li key={s.title}>
                          <button
                            type="button"
                            onClick={() => toggleSection(s.title)}
                            aria-expanded={isOpen}
                            className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-surface-2"
                          >
                            <ChevronDown className={cn("size-4 shrink-0 text-muted transition-transform", !isOpen && "-rotate-90")} aria-hidden="true" />
                            <span className="flex-1 font-medium">{s.title}</span>
                            <span className="text-xs tabular-nums text-muted">
                              {sectionDone}/{s.lessons.length}
                            </span>
                          </button>
                          {isOpen && (
                            <ul className="border-t border-border bg-bg/50">
                              {s.lessons.map((l) => (
                                <li key={l.id}>
                                  <Link href={l.href} className="flex items-center gap-3 py-2 pl-11 pr-4 text-sm hover:bg-surface-2">
                                    <CompletionMark lessonId={l.id} className="size-4" />
                                    <span className="min-w-0 flex-1 truncate">{l.title}</span>
                                    <span className="shrink-0 text-xs text-muted">{l.minutes} хв</span>
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </article>
  );
}

export function RoadmapTimeline({ modules }: { modules: RoadmapModule[] }) {
  const hydrated = useHydrated();
  const completed = useProgress((s) => s.completed);
  const [filter, setFilter] = useState<Filter>("all");
  const [openSet, setOpenSet] = useState<Set<string>>(new Set());

  const rows = useMemo(() => stagesOf(modules), [modules]);

  const stats = useMemo(() => {
    const map = new Map<string, { done: number; total: number; minutes: number; status: Status }>();
    for (const m of modules) {
      const lessons = m.sections.flatMap((s) => s.lessons);
      const done = hydrated ? lessons.filter((l) => completed[l.id]).length : 0;
      const status: Status = lessons.length === 0 ? "soon" : done === 0 ? "new" : done === lessons.length ? "done" : "progress";
      map.set(m.slug, { done, total: lessons.length, minutes: lessons.reduce((n, l) => n + l.minutes, 0), status });
    }
    return map;
  }, [modules, completed, hydrated]);

  const totals = useMemo(() => {
    let lessons = 0;
    let done = 0;
    let minutes = 0;
    for (const s of stats.values()) {
      lessons += s.total;
      done += s.done;
      minutes += s.minutes;
    }
    return { lessons, done, minutes, ready: modules.filter((m) => stats.get(m.slug)!.total > 0).length };
  }, [stats, modules]);

  const toggle = (slug: string) =>
    setOpenSet((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });

  const matches = (slug: string) => {
    const s = stats.get(slug)!.status;
    return filter === "all" || (filter === "progress" && s === "progress") || (filter === "new" && (s === "new" || s === "soon")) || (filter === "done" && s === "done");
  };
  const overallPct = totals.lessons ? Math.round((totals.done / totals.lessons) * 100) : 0;
  const visibleSlugs = modules.filter((m) => matches(m.slug)).map((m) => m.slug);
  const shownRows = rows
    .map((row, i) => ({ row, i, visible: row.filter((m) => matches(m.slug)) }))
    .filter((r) => r.visible.length > 0)
    .map((r, idx, arr) => ({ ...r, last: idx === arr.length - 1 }));
  const allOpen = visibleSlugs.length > 0 && visibleSlugs.every((s) => openSet.has(s));

  return (
    <div>
      <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6" aria-label="Підсумок навчання">
        <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-xl bg-brand/15 text-brand">
              <Rocket className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-2xl font-bold tabular-nums">{overallPct}%</p>
              <p className="text-xs text-muted">загальний прогрес</p>
            </div>
          </div>
          {[
            [totals.ready, "модулів відкрито"],
            [totals.lessons, "уроків"],
            [Math.round(totals.minutes / 60), "годин навчання"],
            [totals.done, "уроків пройдено"],
          ].map(([v, l]) => (
            <div key={l as string}>
              <p className="text-xl font-bold tabular-nums">{v}</p>
              <p className="text-xs text-muted">{l}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-label="Загальний прогрес" aria-valuemin={0} aria-valuemax={100} aria-valuenow={overallPct}>
          <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${overallPct}%` }} />
        </div>
      </section>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        {(
          [
            ["all", "Усі модулі"],
            ["progress", "У процесі"],
            ["new", "Не розпочаті"],
            ["done", "Пройдені"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
            className={cn("rounded-lg border px-3 py-1.5 text-sm", filter === id ? "border-accent bg-accent text-bg font-semibold" : "border-border bg-surface hover:bg-surface-2")}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setOpenSet(allOpen ? new Set() : new Set(visibleSlugs))}
          className="ml-auto text-sm font-medium text-accent hover:underline"
        >
          {allOpen ? "Згорнути всі" : "Розгорнути всі"}
        </button>
      </div>

      <ol className="mt-8">
        {shownRows.map(({ i, visible, last }) => {
          return (
            <li key={i} className={cn("relative pl-12 sm:pl-16", last ? "pb-0" : "pb-10")}>
              {!last && <span className="absolute left-[1.0625rem] top-10 h-[calc(100%-2.5rem)] w-px bg-border-strong sm:left-[1.5625rem]" aria-hidden="true" />}
              <span className="absolute left-0 top-0 flex size-9 items-center justify-center rounded-full bg-brand text-sm font-bold text-bg sm:size-[3.25rem] sm:text-base" aria-hidden="true">
                {i + 1}
              </span>
              <header className="mb-4 pt-0.5 sm:pt-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">Етап {i + 1}</p>
                <h2 className="text-xl font-bold tracking-tight">{STAGES[i]?.title ?? `Етап ${i + 1}`}</h2>
                {STAGES[i] && <p className="mt-0.5 text-sm text-muted">{STAGES[i].text}</p>}
              </header>
              <div className="space-y-3">
                {visible.map((m) => {
                  const s = stats.get(m.slug)!;
                  return <ModuleCard key={m.slug} m={m} open={openSet.has(m.slug)} toggle={() => toggle(m.slug)} status={s.status} done={s.done} total={s.total} minutes={s.minutes} />;
                })}
              </div>
            </li>
          );
        })}
      </ol>
      {visibleSlugs.length === 0 && <p className="mt-8 text-muted">Немає модулів за обраним фільтром.</p>}
    </div>
  );
}

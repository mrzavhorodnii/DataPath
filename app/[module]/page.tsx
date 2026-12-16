import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Clock, Hammer, Target } from "lucide-react";
import { getModuleLessons, groupBySection } from "@/lib/content";
import { MODULES, getModule } from "@/lib/modules";
import { LevelDots } from "@/components/lesson/LevelDots";
import { ModuleCta } from "@/components/progress/ModuleCta";
import { CompletionMark, LessonsProgress } from "@/components/progress/ProgressWidgets";
import { formatMinutes, plural } from "@/lib/utils";

export async function generateMetadata({ params }: { params: Promise<{ module: string }> }): Promise<Metadata> {
  const mod = getModule((await params).module);
  return mod ? { title: mod.title, description: mod.description } : {};
}

export default async function ModulePage({ params }: { params: Promise<{ module: string }> }) {
  const mod = getModule((await params).module);
  if (!mod) notFound();

  const lessons = getModuleLessons(mod.slug);
  const sections = groupBySection(lessons);
  const lessonsWord = (n: number) => `${n} ${plural(n, ["урок", "уроки", "уроків"])}`;
  const requires = mod.requires.map((s) => MODULES.find((m) => m.slug === s)!);

  return (
    <div className="mx-auto max-w-[90rem] px-4 py-10 sm:px-6 sm:py-14">
      <p className="text-sm font-semibold text-accent">Модуль {mod.number}</p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">{mod.title}</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted">{mod.description}</p>

      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
        <span>{lessonsWord(lessons.length)}</span>
        <span className="inline-flex items-center gap-1.5">
          <Clock className="size-4" aria-hidden="true" />
          {formatMinutes(lessons.reduce((n, l) => n + l.minutes, 0))}
        </span>
        {requires.length > 0 && (
          <span>
            Спочатку:{" "}
            {requires.map((r, i) => (
              <span key={r.slug}>
                {i > 0 && ", "}
                <Link href={`/${r.slug}`} className="font-medium text-fg underline underline-offset-2 hover:text-accent">
                  {r.short}
                </Link>
              </span>
            ))}
          </span>
        )}
      </div>


      {lessons.length > 0 && (
        <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center">
          <ModuleCta lessons={lessons.map((l) => ({ id: l.id, href: l.href, title: l.title }))} />
          <LessonsProgress lessonIds={lessons.map((l) => l.id)} className="max-w-sm flex-1" />
        </div>
      )}

      {/* На широкому екрані: уроки зліва, «Чому ви навчитеся» — закріпленою колонкою справа. */}
      <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <aside className="lg:order-last">
          <section className="rounded-xl border border-border bg-surface p-5 sm:p-6 lg:sticky lg:top-20" aria-labelledby="outcomes">
            <h2 id="outcomes" className="flex items-center gap-2 text-base font-semibold">
              <Target className="size-4 text-accent" aria-hidden="true" />
              Чому ви навчитеся
            </h2>
            <ul className="mt-3 space-y-2 text-[0.9375rem]">
              {mod.outcomes.map((o) => (
                <li key={o} className="flex gap-2.5">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                  {o}
                </li>
              ))}
            </ul>
          </section>
        </aside>

        <div className="min-w-0">
          {lessons.length === 0 ? (
            <section className="flex gap-4 rounded-xl border border-dashed border-border-strong p-5 sm:p-6">
              <Hammer className="mt-0.5 size-5 shrink-0 text-muted" aria-hidden="true" />
              <div>
                <h2 className="font-semibold">Модуль ще в розробці</h2>
                <p className="mt-1 text-sm text-muted">
                  Платформа наповнюється за фазами, уроки цього модуля з’являться на фазі {mod.phase}. Загляньте на{" "}
                  <Link href="/" className="font-medium text-fg underline underline-offset-2">
                    головну сторінку
                  </Link>
                  , щоб побачити, з чого почати зараз.
                </p>
              </div>
            </section>
          ) : (
            <div className="space-y-8">
              {sections.map((section) => (
                <section key={section.title} aria-label={section.title}>
                  <h2 className="mb-3 text-base font-semibold">
                    {/^\d/.test(section.title) && <span className="mr-2 font-medium tabular-nums text-muted">{section.title.split(" ")[0]}</span>}
                    {/^\d/.test(section.title) ? section.title.split(" ").slice(1).join(" ") : section.title}
                  </h2>
                  <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
                    {section.lessons.map((l) => (
                      <li key={l.id}>
                        <Link href={l.href} className="flex items-start gap-4 px-4 py-4 hover:bg-surface-2 sm:px-5">
                          <CompletionMark lessonId={l.id} className="mt-0.5" />
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
                              {l.title}
                            </span>
                            <span className="mt-0.5 block text-sm text-muted">{l.summary}</span>
                            <span className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                              <span className="inline-flex items-center gap-1.5">
                                <Clock className="size-3.5" aria-hidden="true" />
                                {formatMinutes(l.minutes)}
                              </span>
                              <LevelDots level={l.level} />
                            </span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

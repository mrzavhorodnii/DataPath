import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Clock, Link2 } from "lucide-react";
import { getAdjacentLessons, getAllLessons, getLesson, getLessonById, getModuleLessons, groupBySection, type LessonMeta } from "@/lib/content";
import { MODULES, getModule, isModuleSlug } from "@/lib/modules";
import { renderMdx } from "@/lib/mdx";
import { LessonProvider } from "@/components/lesson/LessonContext";
import { ToolPreferenceProvider, ToolSwitchBar } from "@/components/lesson/ToolContext";
import { LessonActions } from "@/components/lesson/LessonActions";
import { LessonMobileBar } from "@/components/lesson/LessonMobileBar";
import { LevelDots } from "@/components/lesson/LevelDots";
import { ModuleSidebar } from "@/components/lesson/ModuleSidebar";
import { TableOfContents } from "@/components/lesson/TableOfContents";
import { LessonsProgress } from "@/components/progress/ProgressWidgets";
import { cn, formatMinutes } from "@/lib/utils";

export const dynamicParams = false;

export function generateStaticParams() {
  return getAllLessons().map((l) => ({ module: l.module, lesson: l.slug }));
}

type Params = Promise<{ module: string; lesson: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { module, lesson } = await params;
  const found = isModuleSlug(module) ? getLesson(module, lesson) : undefined;
  return found ? { title: found.title, description: found.summary } : {};
}

export default async function LessonPage({ params }: { params: Params }) {
  const { module, lesson: slug } = await params;
  if (!isModuleSlug(module)) notFound();
  const lesson = getLesson(module, slug);
  const mod = getModule(module);
  if (!lesson || !mod) notFound();

  const content = await renderMdx(lesson.source);
  const moduleLessons = getModuleLessons(module);
  const { prev, next } = getAdjacentLessons(lesson);
  const prerequisites = lesson.prerequisites.map(getLessonById).filter((l) => l !== undefined);
  const related = lesson.related.map(getLessonById).filter((l) => l !== undefined);

  const sidebar = (
    <ModuleSidebar
      moduleTitle={mod.title}
      moduleHref={`/${mod.slug}`}
      sections={groupBySection(moduleLessons).map((s) => ({
        title: s.title,
        lessons: s.lessons.map(({ id, title, href, minutes }) => ({ id, title, href, minutes })),
      }))}
    />
  );
  const toc = <TableOfContents headings={lesson.headings} />;

  return (
    <>
      <LessonMobileBar moduleTitle={mod.title} sidebar={sidebar} toc={toc} />
      <div className="mx-auto grid max-w-[90rem] lg:grid-cols-[17rem_minmax(0,1fr)] xl:grid-cols-[17rem_minmax(0,1fr)_16rem]">
        <aside aria-label="Зміст модуля" className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] overflow-y-auto border-r border-border px-5 py-8 lg:block">
          {sidebar}
        </aside>

        <article className="min-w-0 px-4 py-8 sm:px-8 lg:py-12 xl:px-12">
          <div className="mx-auto max-w-3xl">
            <LessonProvider lessonId={lesson.id}>
              <ToolPreferenceProvider>
                <header className="mb-10">
                  <nav aria-label="Хлібні крихти" className="text-sm text-muted">
                    <Link href={`/${mod.slug}`} className="font-medium text-accent hover:underline">
                      {mod.title}
                    </Link>
                    <span aria-hidden="true"> / </span>
                    <span>{lesson.section}</span>
                  </nav>
                  <h1 className="mt-3 text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{lesson.title}</h1>
                  <p className="mt-4 text-lg text-muted">{lesson.summary}</p>
                  <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="size-4" aria-hidden="true" />
                      {formatMinutes(lesson.minutes)}
                    </span>
                    <LevelDots level={lesson.level} />
                  </div>
                  {prerequisites.length > 0 && (
                    <p className="mt-3 text-sm text-muted">
                      Спочатку пройдіть:{" "}
                      {prerequisites.map((p, i) => (
                        <span key={p.id}>
                          {i > 0 && ", "}
                          <Link href={p.href} className="font-medium text-fg underline underline-offset-2 hover:text-accent">
                            {p.title}
                          </Link>
                        </span>
                      ))}
                    </p>
                  )}
                  {(module === "statistics" || module === "metrics") && <ToolSwitchBar />}
                </header>

                <div className="prose">{content}</div>

                <footer className="mt-14 border-t border-border pt-8">
                  <h2 className="sr-only">Завершення уроку</h2>
                  <LessonActions lessonId={lesson.id} />

                  <LessonNav prev={prev} next={next} />

                  {related.length > 0 && (
                    <section className="mt-8" aria-labelledby="related">
                      <h2 id="related" className="flex items-center gap-2 text-sm font-semibold">
                        <Link2 className="size-4 text-muted" aria-hidden="true" />
                        Пов’язані теми
                      </h2>
                      <ul className="mt-3 space-y-1.5 text-sm">
                        {related.map((r) => (
                          <li key={r.id}>
                            <Link href={r.href} className="font-medium underline underline-offset-2 hover:text-accent">
                              {r.title}
                            </Link>
                            <span className="text-muted"> — {MODULES.find((m) => m.slug === r.module)?.title}</span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                </footer>
              </ToolPreferenceProvider>
            </LessonProvider>
          </div>
        </article>

        <aside aria-label="Зміст уроку та прогрес" className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] overflow-y-auto px-5 py-12 xl:block">
          {toc}
          <div className="mt-8 border-t border-border pt-6">
            <p className="mb-2 text-[0.8125rem] font-semibold text-fg/85">Прогрес модуля</p>
            <LessonsProgress lessonIds={moduleLessons.map((l) => l.id)} />
            <div className="mt-4">
              <LessonActions lessonId={lesson.id} layout="stack" />
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}

function LessonNav({ prev, next, className }: { prev?: LessonMeta; next?: LessonMeta; className?: string }) {
  return (
    <nav aria-label="Навігація між уроками" className={cn("mt-8 grid gap-3 sm:grid-cols-2", className)}>
      {prev ? (
        <Link href={prev.href} className="group rounded-xl border border-border p-4 hover:border-accent-border hover:bg-surface">
          <span className="flex items-center gap-1.5 text-xs text-muted">
            <ArrowLeft className="size-3.5" aria-hidden="true" /> Попередній
          </span>
          <span className="mt-1 block font-medium group-hover:text-accent">{prev.title}</span>
        </Link>
      ) : (
        <span />
      )}
      {next && (
        <Link href={next.href} className="group rounded-xl border border-border p-4 text-right hover:border-accent-border hover:bg-surface sm:col-start-2">
          <span className="flex items-center justify-end gap-1.5 text-xs text-muted">
            Наступний <ArrowRight className="size-3.5" aria-hidden="true" />
          </span>
          <span className="mt-1 block font-medium group-hover:text-accent">{next.title}</span>
        </Link>
      )}
    </nav>
  );
}

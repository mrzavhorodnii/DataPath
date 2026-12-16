import Link from "next/link";
import { Logo } from "./Logo";
import { ModulesMenu } from "./ModulesMenu";
import { MobileNav } from "./MobileNav";
import { CourseBadge } from "@/components/progress/ProgressWidgets";
import { MODULES } from "@/lib/modules";
import { getModuleLessons } from "@/lib/content";

/** Пункти основної навігації: усі стоять прямо в шапці, без меню «Ще». */
export const NAV_LINKS = [
  { href: "/playground", label: "Пісочниці" },
  { href: "/datasets", label: "Датасети" },
  { href: "/glossary", label: "Глосарій" },
  { href: "/cheatsheets", label: "Шпаргалки" },
] as const;

export function Header() {
  const menuModules = MODULES.map((m) => {
    const lessons = getModuleLessons(m.slug);
    return {
      slug: m.slug,
      number: m.number,
      title: m.title,
      description: m.description,
      lessons: lessons.length,
      lessonIds: lessons.map((l) => l.id),
      minutes: lessons.reduce((n, l) => n + l.minutes, 0),
    };
  });
  return (
    <header className="print:hidden sticky top-0 z-40 border-b border-border bg-bg/85 backdrop-blur supports-[backdrop-filter]:bg-bg/70">
      <div className="mx-auto flex h-14 max-w-[90rem] items-center gap-2 px-4 sm:px-6">
        <MobileNav />
        <Logo />
        <nav aria-label="Основна навігація" className="ml-2 hidden items-center gap-0.5 lg:flex xl:ml-4 xl:gap-1">
          <ModulesMenu modules={menuModules} />
          {NAV_LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="whitespace-nowrap rounded-md px-2 py-1.5 xl:px-3 text-sm font-medium text-muted hover:bg-surface-2 hover:text-fg"
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <CourseBadge modules={menuModules.map(({ slug, number, title, lessonIds }) => ({ slug, number, title, lessonIds }))} />
        </div>
      </div>
    </header>
  );
}

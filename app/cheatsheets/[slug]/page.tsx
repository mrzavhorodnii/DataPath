import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { CheatSheetView } from "@/components/cheatsheets/CheatSheetView";
import { PrintButton } from "@/components/cheatsheets/PrintButton";
import { CHEATSHEETS, getCheatSheet } from "@/lib/cheatsheets";
import { getLessonById } from "@/lib/content";

export const dynamicParams = false;

export function generateStaticParams() {
  return CHEATSHEETS.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const sheet = getCheatSheet((await params).slug);
  return sheet ? { title: `Шпаргалка: ${sheet.title}`, description: sheet.subtitle } : {};
}

export default async function CheatsheetPage({ params }: { params: Promise<{ slug: string }> }) {
  const sheet = getCheatSheet((await params).slug);
  if (!sheet) notFound();
  const lessons = sheet.lessons.map((id) => getLessonById(id)).filter((l) => l !== undefined);
  return (
    <div className="mx-auto max-w-[90rem] px-4 py-8 sm:px-6 print:max-w-none print:p-0" data-module={sheet.module}>
      <div className="print:hidden">
        <Link href="/cheatsheets" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Усі шпаргалки
        </Link>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{sheet.title}</h1>
            <p className="mt-1 text-muted">{sheet.subtitle}</p>
          </div>
          <PrintButton />
        </div>
        <p className="mb-6 mt-3 text-sm text-muted">
          У діалозі друку виберіть розмір A4 і вимкніть колонтитули браузера; за бажання збережіть як PDF.
        </p>
      </div>
      <CheatSheetView sheet={sheet} />
      {lessons.length > 0 && (
        <nav aria-label="Детальніше в уроках" className="mt-8 border-t border-border pt-5 print:hidden">
          <h2 className="text-sm font-bold uppercase tracking-wider text-muted">Детальніше в уроках</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {lessons.map((l) => (
              <li key={l.id}>
                <Link href={`/${l.module}/${l.slug}`} className="inline-block rounded-lg border border-border bg-surface px-3 py-1.5 text-sm hover:border-accent">
                  {l.title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}

import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-border print:hidden">
      <div className="mx-auto flex max-w-[90rem] flex-col gap-3 px-4 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>DataPath — шлях до професії аналітика даних. Прогрес зберігається лише у вашому браузері.</p>
        <nav aria-label="Нижня навігація" className="flex gap-4">
          <Link href="/datasets" className="hover:text-fg">Датасети</Link>
          <Link href="/playground" className="hover:text-fg">Пісочниці</Link>
          <Link href="/glossary" className="hover:text-fg">Глосарій</Link>
          <Link href="/cheatsheets" className="hover:text-fg">Шпаргалки</Link>
        </nav>
      </div>
    </footer>
  );
}

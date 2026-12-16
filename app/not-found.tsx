import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <p className="text-sm font-semibold text-brand">Помилка 404</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">Такої сторінки немає</h1>
      <p className="mt-3 text-muted">Можливо, посилання застаріло або урок ще не написано.</p>
      <div className="mt-8 flex justify-center gap-3">
        <Link href="/" className="rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-bg hover:opacity-90">
          На головну
        </Link>
      </div>
    </div>
  );
}

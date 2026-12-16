import type { CheatSheet } from "@/lib/cheatsheets";

/** Шпаргалка: на екрані — картки, під час друку — щільні три колонки на аркуші A4. */
export function CheatSheetView({ sheet }: { sheet: CheatSheet }) {
  return (
    <article className="cheatsheet" data-module={sheet.module}>
      <header className="mb-4 hidden border-b-2 border-accent pb-2 print:block">
        <p className="text-[15pt] font-bold leading-tight">DataPath · шпаргалка: {sheet.title}</p>
        <p className="text-[8.5pt] text-muted">{sheet.subtitle}</p>
      </header>
      <div className="gap-4 sm:columns-2 xl:columns-3 print:columns-3 print:gap-3">
        {sheet.sections.map((sec) => (
          <section
            key={sec.title}
            className="cs-card mb-4 break-inside-avoid rounded-xl border border-border bg-surface p-4 print:mb-2 print:rounded-md print:p-2"
          >
            <h2 className="text-sm font-bold uppercase tracking-wide text-accent print:text-[8pt]">{sec.title}</h2>
            {sec.rows && (
              <dl className="mt-2 divide-y divide-border print:mt-1">
                {sec.rows.map(([code, text]) => (
                  <div key={code} className="py-1.5 print:py-[1.5pt]">
                    <dt className="print:leading-tight">
                      <code className="break-words font-mono text-[0.8125rem] font-semibold print:text-[7.2pt]">{code}</code>
                    </dt>
                    <dd className="text-[0.8125rem] leading-snug text-muted print:text-[7.2pt] print:leading-tight">{text}</dd>
                  </div>
                ))}
              </dl>
            )}
            {sec.notes && (
              <ul className="mt-2 space-y-1 border-t border-border pt-2 text-[0.8125rem] leading-snug print:mt-1 print:pt-1 print:text-[7.2pt]">
                {sec.notes.map((n) => (
                  <li key={n} className="flex gap-1.5">
                    <span aria-hidden="true" className="text-accent">!</span>
                    <span>{n}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
      <p className="mt-2 hidden text-[7pt] text-muted print:block">
        DataPath · навчальні приклади на датасеті ShopFlow · діалект SQL: PostgreSQL
      </p>
    </article>
  );
}

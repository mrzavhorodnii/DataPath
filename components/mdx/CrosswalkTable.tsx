import { SHEETS_ROWS } from "@/lib/sandbox/crosswalk";

/** Таблиця «операція → SQL → Pandas → Google Таблиці». */
export function CrosswalkTable() {
  return (
    <div className="not-prose my-6 overflow-x-auto rounded-xl border border-border">
      <table className="w-full min-w-[48rem] border-collapse text-left text-sm">
        <thead className="bg-surface-2 text-xs uppercase tracking-wide text-muted">
          <tr>
            <th className="px-3 py-2 font-semibold">Операція</th>
            <th className="px-3 py-2 font-semibold">SQL (PostgreSQL)</th>
            <th className="px-3 py-2 font-semibold">Pandas</th>
            <th className="px-3 py-2 font-semibold">Google Таблиці</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border align-top">
          {SHEETS_ROWS.map((r) => {
            return (
              <tr key={r.op}>
                <td className="px-3 py-2 font-medium">
                  {r.op}
                </td>
                <td className="px-3 py-2 font-mono text-xs">{r.sql}</td>
                <td className="px-3 py-2 font-mono text-xs">{r.pandas}</td>
                <td className="px-3 py-2 font-mono text-xs">
                  {r.sheets}
                  {r.note && <span className="mt-1 block font-sans text-xs text-muted">{r.note}</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

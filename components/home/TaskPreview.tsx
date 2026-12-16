import type { ReactNode } from "react";
import { CheckCircle2, Target } from "lucide-react";

const K = ({ children }: { children: ReactNode }) => <span style={{ color: "var(--syn-keyword)" }}>{children}</span>;
const F = ({ children }: { children: ReactNode }) => <span style={{ color: "var(--syn-function)" }}>{children}</span>;
const N = ({ children }: { children: ReactNode }) => <span style={{ color: "var(--syn-number)" }}>{children}</span>;
const C = ({ children }: { children: ReactNode }) => <span style={{ color: "var(--syn-comment)" }}>{children}</span>;

/** Цифри — справжній результат запиту на ShopFlow: виручка виконаних замовлень за IV квартал 2025 року. */
const ROWS = [
  { month: "2025-10-01", revenue: "12 146 516", growth: null },
  { month: "2025-11-01", revenue: "17 856 863", growth: "47.0" },
  { month: "2025-12-01", revenue: "19 478 155", growth: "9.1" },
];

/** Прев’ю завдання для першого екрана головної: умова, запит, результат і автоперевірка — як в уроці. */
export function TaskPreview() {
  return (
    <div data-module="sql" className="relative" role="img" aria-label="Приклад завдання з курсу: SQL-запит із віконною функцією, таблиця результату і повідомлення автоперевірки «Вірно»">
      <div aria-hidden="true" className="overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl shadow-black/10">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-border px-5 py-3 text-xs">
          <span className="font-semibold uppercase tracking-wider text-accent">Завдання</span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-muted">
            <span className="size-2 rounded-full bg-amber-500" />
            Середня
          </span>
          <span className="whitespace-nowrap rounded-full bg-sky-500/15 px-2 py-0.5 font-semibold text-sky-700 dark:text-sky-300">Зі співбесід</span>
        </div>

        <div className="space-y-4 px-5 py-4">
          <div>
            <p className="font-semibold">Зростання виручки до попереднього місяця</p>
            <p className="mt-1 text-sm text-muted">Для кожного місяця IV кварталу порахуйте виручку і зростання до попереднього місяця у відсотках.</p>
          </div>

          <pre className="overflow-x-auto rounded-lg border border-border bg-surface-2 px-4 py-3 font-mono text-[0.78rem] leading-relaxed">
            <C>-- monthly: виручка за місяцями (CTE вище)</C>
            {"\n"}
            <K>SELECT</K> month, revenue,
            {"\n       "}
            <F>round</F>(<N>100.0</N> * (revenue - <F>lag</F>(revenue) <K>OVER</K> w)
            {"\n             "}/ <F>lag</F>(revenue) <K>OVER</K> w, <N>1</N>) <K>AS</K> growth_pct
            {"\n"}
            <K>FROM</K> monthly
            {"\n"}
            <K>WINDOW</K> w <K>AS</K> (<K>ORDER BY</K> month);
          </pre>

          <table className="w-full text-left text-[0.8rem] tabular-nums">
            <thead className="text-xs text-muted">
              <tr className="border-b border-border">
                <th className="py-1.5 pr-3 font-medium">month</th>
                <th className="py-1.5 pr-3 text-right font-medium">revenue</th>
                <th className="py-1.5 text-right font-medium">growth_pct</th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map((r, i) => (
                <tr key={r.month} className="animate-fade-up border-b border-border last:border-0" style={{ animationDelay: `${600 + i * 140}ms` }}>
                  <td className="py-1.5 pr-3 font-mono">{r.month}</td>
                  <td className="py-1.5 pr-3 text-right font-mono">{r.revenue}</td>
                  <td className="py-1.5 text-right font-mono">{r.growth ?? <span className="text-muted">NULL</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="animate-pop flex gap-2.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2.5 text-sm" style={{ animationDelay: "1150ms" }}>
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>
              <span className="font-semibold">Вірно!</span> Результат збігся з еталоном.
            </span>
          </div>
        </div>
      </div>

      <div aria-hidden="true" className="animate-float absolute -bottom-7 -right-3 hidden w-56 rounded-xl border border-border bg-surface p-3 shadow-xl shadow-black/10 sm:block lg:-right-6">
        <p className="flex items-center gap-1.5 text-xs text-muted">
          <Target className="size-3.5 text-brand" />
          Готовність до співбесіди
        </p>
        <p className="mt-0.5 text-sm">
          <span className="text-lg font-bold tabular-nums">64%</span> <span className="font-medium">Практик</span>
        </p>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
          <div className="animate-bar h-full w-[49%] rounded-full bg-brand" style={{ animationDelay: "1400ms" }} />
        </div>
      </div>
    </div>
  );
}

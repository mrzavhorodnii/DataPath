import type { ReactNode } from "react";
import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Два блоки поруч: як не треба і як треба.
 *
 * <CodeCompare>
 *   <Bad note="Чому погано">…блок коду…</Bad>
 *   <Good note="Чому добре">…блок коду…</Good>
 * </CodeCompare>
 */
export function CodeCompare({ children }: { children: ReactNode }) {
  return <div className="not-prose my-6 grid gap-4 lg:grid-cols-2 [&_figure]:my-0">{children}</div>;
}

function Panel({
  tone,
  note,
  children,
}: {
  tone: "bad" | "good";
  note?: string;
  children: ReactNode;
}) {
  const bad = tone === "bad";
  const Icon = bad ? X : Check;
  return (
    <section
      className={cn(
        "min-w-0 overflow-hidden rounded-xl border",
        bad ? "border-red-500/40" : "border-emerald-500/40",
      )}
      aria-label={bad ? "Неправильно" : "Правильно"}
    >
      <div
        className={cn(
          "flex items-center gap-2 px-4 py-2 text-sm font-semibold",
          bad
            ? "bg-red-500/10 text-red-800 dark:text-red-300"
            : "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300",
        )}
      >
        <Icon className="size-4" aria-hidden="true" />
        {bad ? "Неправильно" : "Правильно"}
      </div>
      <div className="min-w-0 [&_figure]:rounded-none [&_figure]:border-0">{children}</div>
      {note && <p className="border-t border-border px-4 py-3 text-sm text-muted">{note}</p>}
    </section>
  );
}

export const Bad = (p: { note?: string; children: ReactNode }) => <Panel tone="bad" {...p} />;
export const Good = (p: { note?: string; children: ReactNode }) => <Panel tone="good" {...p} />;

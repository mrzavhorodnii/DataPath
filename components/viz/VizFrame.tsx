import type { ReactNode } from "react";

/** Спільна рамка візуалізаторів: заголовок, підпис і вміст. */
export function VizFrame({ title, caption, children }: { title: string; caption?: string; children: ReactNode }) {
  return (
    <figure className="not-prose my-8 rounded-xl border border-border bg-surface p-4 sm:p-5">
      <figcaption className="mb-4">
        <p className="text-sm font-semibold">{title}</p>
        {caption && <p className="mt-0.5 text-xs text-muted">{caption}</p>}
      </figcaption>
      {children}
    </figure>
  );
}

export const btn =
  "inline-flex items-center justify-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm font-medium hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40";
export const btnPrimary =
  "inline-flex items-center justify-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-bg hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40";

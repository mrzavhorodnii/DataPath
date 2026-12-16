import { cn } from "@/lib/utils";

const LABELS = { 1: "Початковий", 2: "Середній", 3: "Просунутий" } as const;

export function LevelDots({ level }: { level: 1 | 2 | 3 }) {
  return (
    <span className="inline-flex items-center gap-1.5" title={`Складність: ${LABELS[level]}`}>
      <span className="flex gap-0.5" aria-hidden="true">
        {[1, 2, 3].map((i) => (
          <span key={i} className={cn("size-2 rounded-full", i <= level ? "bg-accent" : "bg-border-strong")} />
        ))}
      </span>
      <span className="sr-only">Складність: </span>
      {LABELS[level]}
    </span>
  );
}

"use client";

import { Check } from "lucide-react";
import { useHydrated, useProgress } from "@/lib/progress/store";
import { celebrate } from "@/lib/celebrate";
import { cn } from "@/lib/utils";

export function LessonActions({ lessonId, layout = "row" }: { lessonId: string; layout?: "row" | "stack" }) {
  const hydrated = useHydrated();
  const done = useProgress((s) => Boolean(s.completed[lessonId]));
  const complete = useProgress((s) => s.completeLesson);
  const uncomplete = useProgress((s) => s.uncompleteLesson);

  const isDone = hydrated && done;

  return (
    <div className={cn("flex gap-2", layout === "stack" ? "flex-col" : "flex-wrap items-center")}>
      <button
        type="button"
        onClick={(e) => {
          if (isDone) uncomplete(lessonId);
          else {
            complete(lessonId);
            celebrate(e.currentTarget, 30);
          }
        }}
        aria-pressed={isDone}
        className={cn(
          "inline-flex items-center justify-center gap-x-2 gap-y-1 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors",
          layout === "stack" && "flex-wrap",
          isDone
            ? "border border-accent-border bg-accent-soft text-accent hover:bg-accent-soft/70"
            : "bg-accent text-bg hover:opacity-90",
        )}
      >
        {isDone && <Check className="size-4 shrink-0" strokeWidth={3} aria-hidden="true" />}
        <span className="whitespace-nowrap">{isDone ? "Урок пройдено" : "Позначити пройденим"}</span>
      </button>
    </div>
  );
}

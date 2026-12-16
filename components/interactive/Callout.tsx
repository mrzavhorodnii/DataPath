import type { ReactNode } from "react";
import { AlertTriangle, Brain, Building2, Lightbulb, Target, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type CalloutKind = "tip" | "mistake" | "interview" | "work" | "intuition";

const KINDS: Record<CalloutKind, { label: string; Icon: LucideIcon; box: string; title: string }> = {
  tip: {
    label: "Лайфхак",
    Icon: Lightbulb,
    box: "border-amber-500/40 bg-amber-500/10",
    title: "text-amber-800 dark:text-amber-300",
  },
  mistake: {
    label: "Типова помилка",
    Icon: AlertTriangle,
    box: "border-red-500/40 bg-red-500/10",
    title: "text-red-800 dark:text-red-300",
  },
  interview: {
    label: "На співбесіді",
    Icon: Target,
    box: "border-sky-500/40 bg-sky-500/10",
    title: "text-sky-800 dark:text-sky-300",
  },
  work: {
    label: "У реальній роботі",
    Icon: Building2,
    box: "border-emerald-500/40 bg-emerald-500/10",
    title: "text-emerald-800 dark:text-emerald-300",
  },
  intuition: {
    label: "Інтуїція",
    Icon: Brain,
    box: "border-violet-500/40 bg-violet-500/10",
    title: "text-violet-800 dark:text-violet-300",
  },
};

interface CalloutProps {
  kind: CalloutKind;
  /** Заголовок після типу виноски, наприклад «Лайфхак: …». */
  title?: string;
  children: ReactNode;
}

export function Callout({ kind, title, children }: CalloutProps) {
  const { label, Icon, box, title: titleColor } = KINDS[kind];
  return (
    <div
      role="note"
      className={cn("not-prose my-6 rounded-xl border p-4 text-[0.9375rem] leading-relaxed sm:p-5", box)}
      aria-label={label}
    >
      <div className={cn("mb-2 flex items-center gap-2 text-sm font-semibold", titleColor)}>
        <Icon className="size-[18px] shrink-0" aria-hidden="true" />
        <span>{title ? `${label}: ${title}` : label}</span>
      </div>
      <div className="space-y-3 [&_a]:font-medium [&_a]:underline [&_a]:underline-offset-2 [&_code]:rounded [&_code]:border [&_code]:border-border [&_code]:bg-surface [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.85em] [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5">
        {children}
      </div>
    </div>
  );
}

type Shortcut = Omit<CalloutProps, "kind">;
export const Tip = (p: Shortcut) => <Callout kind="tip" {...p} />;
export const Mistake = (p: Shortcut) => <Callout kind="mistake" {...p} />;
export const Interview = (p: Shortcut) => <Callout kind="interview" {...p} />;
export const RealWork = (p: Shortcut) => <Callout kind="work" {...p} />;
export const Intuition = (p: Shortcut) => <Callout kind="intuition" {...p} />;

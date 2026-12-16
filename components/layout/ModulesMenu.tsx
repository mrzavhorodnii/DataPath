"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Map as MapIcon } from "lucide-react";
import { cn, formatMinutes, plural } from "@/lib/utils";

export interface MenuModule {
  slug: string;
  number: number;
  title: string;
  description: string;
  lessons: number;
  minutes: number;
}

export function ModulesMenu({ modules }: { modules: MenuModule[] }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const active = modules.find((m) => pathname === `/${m.slug}` || pathname.startsWith(`/${m.slug}/`))?.slug;

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1.5 xl:px-3 text-sm font-medium hover:bg-surface-2 hover:text-fg",
          open ? "bg-surface-2 text-fg" : "text-muted",
        )}
      >
        Курси
        <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-50 mt-2 w-[44rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl">
          <div className="flex items-center justify-between border-b border-border px-5 py-3">
            <p className="text-sm font-semibold">Курси DataPath</p>
            <p className="text-xs text-muted">{modules.length} модулів: від основ до співбесіди</p>
          </div>
          <ul className="grid grid-cols-2 gap-1.5 p-3">
            {modules.map((m) => {
              const lessonCount = m.lessons;
              const minutes = m.minutes;
              const ready = lessonCount > 0;
              return (
                <li key={m.slug} data-module={m.slug}>
                  <Link
                    href={`/${m.slug}`}
                    aria-current={active === m.slug ? "page" : undefined}
                    className={cn(
                      "group flex h-full items-start gap-3 rounded-xl border border-transparent px-3 py-2.5 transition-colors hover:border-accent-border hover:bg-surface-2",
                      active === m.slug && "border-accent-border bg-accent-soft/40",
                    )}
                  >
                    <span
                      className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-sm font-bold text-accent"
                      aria-hidden="true"
                    >
                      {m.number}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold group-hover:text-accent">{m.title}</span>
                      <span className="mt-0.5 line-clamp-2 text-xs text-muted">{m.description}</span>
                      <span className="mt-1 block text-[0.6875rem] text-muted">
                        {ready ? (
                          <>
                            {lessonCount} {plural(lessonCount, ["урок", "уроки", "уроків"])} · {formatMinutes(minutes)}
                          </>
                        ) : (
                          "Незабаром"
                        )}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="flex items-center justify-between border-t border-border bg-surface-2/60 px-5 py-3 text-sm">
            <Link href="/" className="inline-flex items-center gap-2 font-medium hover:text-accent">
              <MapIcon className="size-4" aria-hidden="true" />
              Програма курсу
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

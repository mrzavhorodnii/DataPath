"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { getGlossaryEntry } from "@/lib/glossary";
import { InlineText } from "./InlineText";

const WIDTH = 320;
const GAP = 8;

/** Термін зі спливаючим визначенням: `<Glossary term="join">JOIN</Glossary>`. */
export function Glossary({ term, children }: { term: string; children: ReactNode }) {
  const entry = getGlossaryEntry(term);
  const tooltipId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  const show = useCallback(() => {
    clearTimeout(closeTimer.current);
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.min(WIDTH, window.innerWidth - 16);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
    setPos({ top: rect.bottom + GAP, left });
  }, []);

  const hide = useCallback(() => {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setPos(null), 120);
  }, []);

  useEffect(() => {
    if (!pos) return;
    const close = () => setPos(null);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    const onPointer = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!triggerRef.current?.contains(t) && !document.getElementById(tooltipId)?.contains(t)) close();
    };
    window.addEventListener("scroll", close, { passive: true });
    window.addEventListener("resize", close);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("scroll", close);
      window.removeEventListener("resize", close);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [pos, tooltipId]);

  useEffect(() => {
    if (!entry) console.error(`[Glossary] термін «${term}» не знайдено в data/glossary.json`);
  }, [entry, term]);

  if (!entry) return <span className="underline decoration-red-500 decoration-wavy">{children}</span>;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-describedby={pos ? tooltipId : undefined}
        aria-expanded={Boolean(pos)}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        onClick={() => (pos ? setPos(null) : show())}
        className="cursor-help border-b border-dotted border-current bg-transparent p-0 font-[inherit] text-inherit"
      >
        {children}
      </button>
      {pos &&
        createPortal(
          <div
            id={tooltipId}
            role="tooltip"
            onMouseEnter={() => clearTimeout(closeTimer.current)}
            onMouseLeave={hide}
            style={{ top: pos.top, left: pos.left, width: Math.min(WIDTH, window.innerWidth - 16) }}
            className="fixed z-[55] rounded-lg border border-border bg-surface p-3 text-left text-sm leading-relaxed text-fg shadow-xl"
          >
            <p className="font-semibold">
              {entry.term}
              <span className="ml-2 text-xs font-normal text-muted">{entry.en}</span>
            </p>
            <p className="mt-1 text-muted">
              <InlineText text={entry.definition} />
            </p>
            <Link href={`/glossary#${entry.id}`} className="mt-2 inline-block text-xs font-medium text-brand underline underline-offset-2">
              У глосарії
            </Link>
          </div>,
          document.body,
        )}
    </>
  );
}

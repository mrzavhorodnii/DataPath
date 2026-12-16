"use client";

import { useEffect, useState } from "react";
import type { Heading } from "@/lib/content";
import { cn } from "@/lib/utils";

export function TableOfContents({ headings }: { headings: Pick<Heading, "id" | "text" | "depth">[] }) {
  const [activeId, setActiveId] = useState<string | null>(headings[0]?.id ?? null);

  useEffect(() => {
    const elements = headings.map((h) => document.getElementById(h.id)).filter((el): el is HTMLElement => el !== null);
    if (!elements.length) return;

    // Активний — останній заголовок, який вже піднявся вище верхньої чверті екрана.
    const update = () => {
      const threshold = window.innerHeight * 0.25;
      let current = elements[0].id;
      for (const el of elements) {
        if (el.getBoundingClientRect().top <= threshold) current = el.id;
        else break;
      }
      setActiveId(current);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [headings]);

  if (!headings.length) return null;

  return (
    <nav aria-label="Зміст уроку" className="text-sm">
      <p className="mb-2 text-[0.8125rem] font-semibold text-fg/85">На цій сторінці</p>
      <ul className="space-y-1 border-l border-border">
        {headings.map((h) => (
          <li key={h.id}>
            <a
              href={`#${h.id}`}
              aria-current={activeId === h.id ? "location" : undefined}
              className={cn(
                "-ml-px block border-l py-1 leading-snug",
                h.depth === 3 ? "pl-6" : "pl-3",
                activeId === h.id
                  ? "border-accent font-medium text-accent"
                  : "border-transparent text-muted hover:border-border-strong hover:text-fg",
              )}
            >
              {h.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

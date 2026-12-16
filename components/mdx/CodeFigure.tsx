"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Check, Copy } from "lucide-react";

const LANG_LABEL: Record<string, string> = {
  sql: "SQL",
  python: "Python",
  py: "Python",
  bash: "Shell",
  shell: "Shell",
  json: "JSON",
  dax: "DAX",
  excel: "Excel",
  m: "Power Query M",
  csv: "CSV",
  text: "Текст",
  txt: "Текст",
};

/** Обгортка над блоком коду від rehype-pretty-code: підпис мови й кнопка «Копіювати». */
export function CodeFigure({ children, ...rest }: ComponentProps<"figure">) {
  const ref = useRef<HTMLElement>(null);
  const [lang, setLang] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const pre = ref.current?.querySelector("pre");
    setLang(pre?.getAttribute("data-language") ?? "");
    // Прокручуваний блок має отримувати фокус з клавіатури.
    pre?.setAttribute("tabindex", "0");
  }, []);

  const copy = async () => {
    const text = ref.current?.querySelector("pre code")?.textContent ?? "";
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* буфер обміну недоступний — мовчки нічого не робимо */
    }
  };

  return (
    <figure
      {...rest}
      ref={ref}
      className="not-prose my-6 overflow-hidden rounded-xl border border-border bg-surface-2 font-mono"
    >
      <div className="flex h-9 items-center justify-between border-b border-border px-4 font-sans">
        <span className="text-xs font-medium text-muted">{LANG_LABEL[lang] ?? lang}</span>
        <button
          type="button"
          onClick={copy}
          className="-mr-2 inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-muted hover:bg-surface hover:text-fg"
          aria-label={copied ? "Скопійовано" : "Скопіювати код"}
        >
          {copied ? <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="size-3.5" />}
          {copied ? "Скопійовано" : "Копіювати"}
        </button>
      </div>
      {children}
    </figure>
  );
}

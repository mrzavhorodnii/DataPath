"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, BookText, CornerDownLeft, FileText, Search } from "lucide-react";
import { SEARCH_INDEX_URL, type SearchEntry } from "@/lib/search";
import { cn } from "@/lib/utils";
import { withBase } from "@/lib/base-path";

export const OPEN_SEARCH_EVENT = "datapath:open-search";

type Status = "idle" | "loading" | "ready" | "error";
interface SearchIndex {
  search: (query: string) => SearchEntry[];
}

const FIELD_WEIGHT = { title: 6, headings: 3, text: 1 } as const;

async function buildIndex(): Promise<SearchIndex> {
  const [{ Document }, entries] = await Promise.all([
    import("flexsearch"),
    fetch(withBase(SEARCH_INDEX_URL)).then((r) => {
      if (!r.ok) throw new Error(`search index: HTTP ${r.status}`);
      return r.json() as Promise<SearchEntry[]>;
    }),
  ]);

  const byId = new Map(entries.map((e) => [e.id, e]));
  const doc = new Document<SearchEntry>({
    tokenize: "forward",
    document: { id: "id", index: ["title", "headings", "text"] },
  });
  for (const e of entries) doc.add(e);

  return {
    search(query) {
      const scores = new Map<string, number>();
      for (const group of doc.search(query, { limit: 30 })) {
        const weight = FIELD_WEIGHT[group.field as keyof typeof FIELD_WEIGHT] ?? 1;
        group.result.forEach((id, rank) => {
          const key = String(id);
          scores.set(key, (scores.get(key) ?? 0) + weight * (1 - rank / 100));
        });
      }
      return [...scores.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([id]) => byId.get(id))
        .filter((e): e is SearchEntry => e !== undefined)
        .slice(0, 12);
    },
  };
}

export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [active, setActive] = useState(0);
  const indexRef = useRef<SearchIndex | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const close = useCallback(() => setOpen(false), []);

  // Відкриття: ⌘K / Ctrl+K, «/» поза полями введення, подія з кнопки в шапці.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target?.closest("input, textarea, select, [contenteditable='true']");
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setOpen(true);
      }
    };
    const onOpen = () => setOpen(true);
    document.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_SEARCH_EVENT, onOpen);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_SEARCH_EVENT, onOpen);
    };
  }, []);

  // Індекс завантажується ліниво під час першого відкриття.
  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    if (indexRef.current || status === "loading") return;
    setStatus("loading");
    buildIndex()
      .then((idx) => {
        indexRef.current = idx;
        setStatus("ready");
      })
      .catch(() => setStatus("error"));
  }, [open, status]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim();
    if (!q || status !== "ready" || !indexRef.current) return [];
    return indexRef.current.search(q);
  }, [query, status]);

  useEffect(() => setActive(0), [query]);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const go = useCallback(
    (entry: SearchEntry) => {
      close();
      setQuery("");
      router.push(entry.url);
    },
    [close, router],
  );

  if (!open) return null;

  const onInputKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") close();
    else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, Math.max(results.length - 1, 0)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && results[active]) {
      e.preventDefault();
      go(results[active]);
    }
  };

  const hasQuery = query.trim().length > 0;

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center px-4 pt-[12vh]" role="presentation">
      <div className="absolute inset-0 bg-black/50" onClick={close} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Пошук по сайту"
        className="relative w-full max-w-3xl overflow-hidden rounded-xl border border-border bg-surface shadow-2xl"
      >
        <div className="flex items-center gap-3 border-b border-border px-4">
          <Search className="size-5 shrink-0 text-muted" aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onInputKey}
            role="combobox"
            aria-expanded={results.length > 0}
            aria-controls="search-results"
            aria-activedescendant={results[active] ? `search-result-${active}` : undefined}
            aria-autocomplete="list"
            placeholder="Урок, тема або термін…"
            className="h-14 w-full bg-transparent text-base outline-none focus-visible:outline-none placeholder:text-muted"
            autoComplete="off"
            spellCheck={false}
          />
          <kbd className="hidden rounded border border-border bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] text-muted sm:block">
            Esc
          </kbd>
        </div>

        <div className="max-h-[55vh] overflow-y-auto overscroll-contain">
          {status === "loading" && <p className="px-4 py-6 text-center text-sm text-muted">Завантажую індекс…</p>}
          {status === "error" && (
            <p className="px-4 py-6 text-center text-sm text-red-600 dark:text-red-400">
              Не вдалося завантажити пошуковий індекс. Оновіть сторінку й спробуйте ще раз.
            </p>
          )}
          {status === "ready" && !hasQuery && (
            <p className="px-4 py-6 text-center text-sm text-muted">
              Почніть вводити — наприклад, «віконні функції», «retention» або «JOIN».
            </p>
          )}
          {status === "ready" && hasQuery && results.length === 0 && (
            <p className="px-4 py-6 text-center text-sm text-muted">Нічого не знайдено за запитом «{query.trim()}».</p>
          )}
          {results.length > 0 && (
            <ul ref={listRef} id="search-results" role="listbox" aria-label="Результати пошуку" className="p-2">
              {results.map((r, i) => {
                const Icon = r.kind === "glossary" ? BookText : r.kind === "cheatsheet" ? FileText : BookOpen;
                return (
                  <li key={r.id} role="presentation">
                    <button
                      type="button"
                      role="option"
                      id={`search-result-${i}`}
                      data-index={i}
                      aria-selected={i === active}
                      onMouseMove={() => setActive(i)}
                      onClick={() => go(r)}
                      data-module={r.module}
                      className={cn(
                        "flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left",
                        i === active && "bg-surface-2",
                      )}
                    >
                      <Icon className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline gap-2">
                          <span className="truncate text-sm font-medium">{r.title}</span>
                          <span className="shrink-0 text-xs text-accent">{r.moduleTitle}</span>
                        </span>
                        <span className="mt-0.5 line-clamp-2 block text-xs text-muted">{r.summary}</span>
                      </span>
                      {i === active && <CornerDownLeft className="mt-1 size-4 shrink-0 text-muted" aria-hidden="true" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

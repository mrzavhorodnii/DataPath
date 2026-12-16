"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { InlineText } from "@/components/interactive/InlineText";
import { getGlossaryEntry, type GlossaryEntry } from "@/lib/glossary";
import { cn, plural } from "@/lib/utils";

type Mode = "alphabet" | "topic";

const firstLetter = (term: string) => {
  const ch = term.trim().charAt(0).toUpperCase();
  return /[A-ZА-ЯІЇЄҐ]/.test(ch) ? ch : "#";
};
const isLatin = (l: string) => /[A-Z]/.test(l);

export function GlossaryList({ entries }: { entries: GlossaryEntry[] }) {
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<Mode>("alphabet");
  const [letter, setLetter] = useState<string | null>(null);
  const [topic, setTopic] = useState<string | null>(null);

  const topics = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of entries) counts.set(e.topic, (counts.get(e.topic) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [entries]);

  const letters = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of entries) counts.set(firstLetter(e.term), (counts.get(firstLetter(e.term)) ?? 0) + 1);
    return counts;
  }, [entries]);

  const cyr = [...letters.keys()].filter((l) => !isLatin(l) && l !== "#").sort((a, b) => a.localeCompare(b, "uk"));
  const lat = [...letters.keys()].filter(isLatin).sort();
  const other = letters.has("#") ? ["#"] : [];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      if (mode === "alphabet" && letter && firstLetter(e.term) !== letter) return false;
      if (mode === "topic" && topic && e.topic !== topic) return false;
      return !q || [e.term, e.en, e.definition].some((s) => s.toLowerCase().includes(q));
    });
  }, [entries, query, mode, letter, topic]);

  // Групи для виводу: за літерами або за темами.
  const groups = useMemo(() => {
    const map = new Map<string, GlossaryEntry[]>();
    for (const e of filtered) {
      const key = mode === "alphabet" ? firstLetter(e.term) : e.topic;
      map.set(key, [...(map.get(key) ?? []), e]);
    }
    const keys = [...map.keys()];
    if (mode === "alphabet") {
      keys.sort((a, b) => Number(isLatin(a)) - Number(isLatin(b)) || a.localeCompare(b, "uk"));
    } else {
      keys.sort((a, b) => (topics.findIndex((t) => t[0] === a) - topics.findIndex((t) => t[0] === b)));
    }
    return keys.map((k) => ({ key: k, items: map.get(k)! }));
  }, [filtered, mode, topics]);

  const chip = (active: boolean) =>
    cn(
      "rounded-lg border px-3 py-1.5 text-sm transition-colors",
      active ? "border-accent bg-accent text-bg font-semibold" : "border-border bg-surface hover:bg-surface-2",
    );
  const letterBtn = (l: string) => {
    const active = letter === l;
    return (
      <button
        key={l}
        type="button"
        onClick={() => setLetter(active ? null : l)}
        aria-pressed={active}
        title={`${letters.get(l)} ${plural(letters.get(l) ?? 0, ["термін", "терміни", "термінів"])}`}
        className={cn(
          "flex size-8 items-center justify-center rounded-md border text-sm font-medium transition-colors",
          active ? "border-accent bg-accent text-bg" : "border-border bg-surface hover:bg-surface-2",
        )}
      >
        {l}
      </button>
    );
  };

  return (
    <>
      <div className="relative mt-6">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Знайти термін…"
          aria-label="Фільтр термінів"
          className="h-11 w-full rounded-lg border border-border bg-surface pl-10 pr-3 text-base outline-none focus:border-accent"
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-lg border border-border p-0.5" role="tablist" aria-label="Режим перегляду">
          {(
            [
              ["alphabet", "За алфавітом"],
              ["topic", "За темами"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={mode === id}
              onClick={() => setMode(id)}
              className={cn("rounded-md px-3 py-1.5 text-sm font-medium", mode === id ? "bg-surface-2 text-fg" : "text-muted hover:text-fg")}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="text-sm text-muted">
          Знайдено: {filtered.length} з {entries.length}
        </span>
        {(letter || topic || query) && (
          <button
            type="button"
            onClick={() => {
              setLetter(null);
              setTopic(null);
              setQuery("");
            }}
            className="text-sm font-medium text-accent hover:underline"
          >
            Скинути фільтри
          </button>
        )}
      </div>

      {mode === "alphabet" ? (
        <div className="mt-4 space-y-2" aria-label="Фільтр за першою літерою">
          <div className="flex flex-wrap gap-1.5">{cyr.map(letterBtn)}</div>
          <div className="flex flex-wrap gap-1.5">{[...lat, ...other].map(letterBtn)}</div>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2" aria-label="Фільтр за темою">
          <button type="button" onClick={() => setTopic(null)} aria-pressed={topic === null} className={chip(topic === null)}>
            Усі теми
          </button>
          {topics.map(([t, n]) => (
            <button key={t} type="button" onClick={() => setTopic(topic === t ? null : t)} aria-pressed={topic === t} className={chip(topic === t)}>
              {t} <span className={cn("ml-1 text-xs", topic === t ? "opacity-80" : "text-muted")}>{n}</span>
            </button>
          ))}
        </div>
      )}

      {filtered.length === 0 ? (
        <p className="mt-8 text-muted">Нічого не знайдено. Змініть запит або скиньте фільтри.</p>
      ) : (
        <div className="mt-6 space-y-8">
          {groups.map((g) => (
            <section key={g.key} aria-label={g.key}>
              <h2 className="sticky top-14 z-10 -mx-1 border-b border-border bg-bg/90 px-1 py-2 text-sm font-bold uppercase tracking-wider text-accent backdrop-blur">
                {g.key}
                <span className="ml-2 font-normal normal-case tracking-normal text-muted">{g.items.length}</span>
              </h2>
              <dl className="grid gap-x-10 lg:grid-cols-2">
                {g.items.map((e) => (
                  <div key={e.id} id={e.id} className="scroll-mt-28 border-b border-border py-4 target:rounded-lg target:bg-accent-soft target:px-3">
                    <dt className="font-semibold">
                      {e.term}
                      <span className="ml-2 text-sm font-normal text-muted">{e.en}</span>
                      {mode === "alphabet" && <span className="ml-2 rounded-full bg-surface-2 px-2 py-0.5 text-xs font-normal text-muted">{e.topic}</span>}
                    </dt>
                    <dd className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted">
                      <InlineText text={e.definition} />
                    </dd>
                    {e.see && e.see.length > 0 && (
                      <dd className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
                        <span className="text-muted">Див. також:</span>
                        {e.see.map((id) => {
                          const rel = getGlossaryEntry(id);
                          return rel ? (
                            <a key={id} href={`#${id}`} onClick={() => { setQuery(""); setLetter(null); setTopic(null); }} className="font-medium text-accent hover:underline">
                              {rel.term}
                            </a>
                          ) : null;
                        })}
                      </dd>
                    )}
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

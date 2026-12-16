"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Dices, Play, RotateCcw, Search, X } from "lucide-react";
import { QUESTIONS, TOPIC_LABEL, type InterviewQuestion, type InterviewTopic } from "@/lib/interview";
import { useHydrated, useProgress, type InterviewVerdict } from "@/lib/progress/store";
import { cn } from "@/lib/utils";

const TOPICS = Object.keys(TOPIC_LABEL) as InterviewTopic[];
const LEVEL_LABEL = { 1: "Junior", 2: "Junior+", 3: "Middle" } as const;

type Verdict = InterviewVerdict;

function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function Answer({ text }: { text: string }) {
  return (
    <div className="mt-2 space-y-2 rounded-lg border border-border bg-surface-2 p-3 text-sm leading-relaxed">
      {text.split("\n\n").map((p, i) => (
        <p key={i}>{p}</p>
      ))}
    </div>
  );
}

const chip = (on: boolean) => cn("rounded-lg border px-2.5 py-1 text-sm", on ? "border-accent bg-accent text-bg font-semibold" : "border-border bg-surface hover:bg-surface-2");

/** Банк питань для співбесіди: перегляд з фільтрами і режим тренування з таймером та самооцінкою. */
export default function InterviewTrainer() {
  const [mode, setMode] = useState<"browse" | "train">("browse");
  const [topics, setTopics] = useState<Set<InterviewTopic>>(new Set());
  const [level, setLevel] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const hydrated = useHydrated();
  const stored = useProgress((s) => s.interview);
  const setVerdict = useProgress((s) => s.setInterviewVerdict);
  const verdicts: Record<string, Verdict> = hydrated ? stored : {};

  // тренування
  const [count, setCount] = useState(10);
  const [seconds, setSeconds] = useState(90);
  const [session, setSession] = useState<InterviewQuestion[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [shown, setShown] = useState(false);
  const [left, setLeft] = useState(0);
  const [results, setResults] = useState<Record<string, Verdict>>({});
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const pool = useMemo(() => {
    const q = query.trim().toLowerCase();
    return QUESTIONS.filter((x) => (topics.size === 0 || topics.has(x.topic)) && (!level || x.level === level) && (!q || x.q.toLowerCase().includes(q) || x.a.toLowerCase().includes(q)));
  }, [topics, level, query]);

  // Оцінки зберігаються в загальному прогресі: потрапляють в експорт.
  const remember = (id: string, v: Verdict) => setVerdict(id, v);

  const toggleTopic = (t: InterviewTopic) =>
    setTopics((cur) => {
      const next = new Set(cur);
      if (next.has(t)) next.delete(t);
      else next.add(t);
      return next;
    });

  const stopTimer = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };
  useEffect(() => stopTimer, []);

  const startTimer = (s: number) => {
    stopTimer();
    setLeft(s);
    timer.current = setInterval(() => setLeft((v) => (v > 0 ? v - 1 : 0)), 1000);
  };

  const start = () => {
    const picked = shuffle(pool).slice(0, count);
    if (!picked.length) return;
    setSession(picked);
    setIdx(0);
    setShown(false);
    setResults({});
    startTimer(seconds);
  };

  const grade = (v: Verdict) => {
    if (!session) return;
    const q = session[idx];
    setResults((r) => ({ ...r, [q.id]: v }));
    remember(q.id, v);
    if (idx + 1 < session.length) {
      setIdx(idx + 1);
      setShown(false);
      startTimer(seconds);
    } else {
      stopTimer();
      setIdx(session.length);
    }
  };

  const known = QUESTIONS.filter((q) => verdicts[q.id] === "known").length;
  const finished = session && idx >= session.length;

  const weak = useMemo(() => {
    if (!session || !finished) return [] as [InterviewTopic, number][];
    const m = new Map<InterviewTopic, number>();
    for (const q of session) if (results[q.id] === "unknown") m.set(q.topic, (m.get(q.topic) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [session, finished, results]);

  const mm = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  return (
    <div className="not-prose my-8 rounded-xl border border-border bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="text-sm font-semibold">
          Питань у банку: {QUESTIONS.length} · «знаю»: <span className="text-accent">{known}</span>
        </p>
        <div className="ml-auto flex gap-1.5" role="tablist" aria-label="Режим">
          {(
            [
              ["browse", "Список"],
              ["train", "Тренування"],
            ] as const
          ).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={mode === id} onClick={() => setMode(id)} className={chip(mode === id)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Теми">
        {TOPICS.map((t) => (
          <button key={t} type="button" aria-pressed={topics.has(t)} onClick={() => toggleTopic(t)} className={chip(topics.has(t))}>
            {TOPIC_LABEL[t]}
          </button>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {([1, 2, 3] as const).map((l) => (
          <button key={l} type="button" aria-pressed={level === l} onClick={() => setLevel(level === l ? null : l)} className={chip(level === l)}>
            {LEVEL_LABEL[l]}
          </button>
        ))}
        {mode === "browse" && (
          <div className="relative ml-auto min-w-[12rem] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Пошук за питаннями та відповідями…" aria-label="Пошук" className="h-9 w-full rounded-lg border border-border bg-surface pl-8 pr-2 text-sm outline-none focus:border-accent" />
          </div>
        )}
      </div>
      <p className="mt-2 text-xs text-muted">За фільтрами: {pool.length}</p>

      {mode === "browse" ? (
        <ul className="mt-3 divide-y divide-border overflow-hidden rounded-lg border border-border">
          {pool.length === 0 && <li className="p-4 text-sm text-muted">Немає питань за вибраними фільтрами.</li>}
          {pool.map((x) => (
            <li key={x.id}>
              <button type="button" aria-expanded={open === x.id} onClick={() => setOpen(open === x.id ? null : x.id)} className="flex w-full items-start gap-2 px-3 py-2.5 text-left hover:bg-surface-2">
                <span className={cn("mt-1 size-2.5 shrink-0 rounded-full", verdicts[x.id] === "known" ? "bg-green-500" : verdicts[x.id] === "unknown" ? "bg-red-500" : "bg-border-strong")} aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium leading-snug">{x.q}</span>
                  <span className="mt-0.5 block text-xs text-muted">
                    {TOPIC_LABEL[x.topic]} · {LEVEL_LABEL[x.level]}
                  </span>
                </span>
              </button>
              {open === x.id && (
                <div className="px-3 pb-3">
                  <Answer text={x.a} />
                  <div className="mt-2 flex gap-2">
                    <button type="button" onClick={() => remember(x.id, "known")} className={cn(chip(verdicts[x.id] === "known"), "inline-flex items-center gap-1")}>
                      <Check className="size-4" aria-hidden="true" />
                      Знаю
                    </button>
                    <button type="button" onClick={() => remember(x.id, "unknown")} className={cn(chip(verdicts[x.id] === "unknown"), "inline-flex items-center gap-1")}>
                      <X className="size-4" aria-hidden="true" />
                      Повторити
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-3">
          {!session && (
            <div className="rounded-lg border border-border p-4">
              <div className="flex flex-wrap items-center gap-4 text-sm">
                <label className="flex items-center gap-2">
                  Питань
                  <select value={count} onChange={(e) => setCount(Number(e.target.value))} className="rounded-lg border border-border bg-surface px-2 py-1">
                    {[5, 10, 15, 20].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-2">
                  На питання
                  <select value={seconds} onChange={(e) => setSeconds(Number(e.target.value))} className="rounded-lg border border-border bg-surface px-2 py-1">
                    {[60, 90, 120, 180].map((n) => (
                      <option key={n} value={n}>
                        {n} с
                      </option>
                    ))}
                  </select>
                </label>
                <button type="button" onClick={start} disabled={pool.length === 0} className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 font-semibold text-bg hover:opacity-90 disabled:opacity-40">
                  <Play className="size-4" aria-hidden="true" />
                  Почати
                </button>
              </div>
              <p className="mt-2 text-xs text-muted">Питання обираються випадково з поточних фільтрів. Відповідайте вголос, потім звіряйтеся з еталоном і чесно оцініть себе.</p>
            </div>
          )}

          {session && !finished && (
            <div className="rounded-lg border border-border p-4">
              <div className="flex items-center justify-between text-xs text-muted">
                <span>
                  Питання {idx + 1} з {session.length} · {TOPIC_LABEL[session[idx].topic]} · {LEVEL_LABEL[session[idx].level]}
                </span>
                <span className={cn("rounded px-2 py-0.5 font-mono text-sm", left === 0 ? "bg-red-500/20 text-red-600 dark:text-red-400" : "bg-surface-2 text-fg")} role="timer" aria-label="Залишилось часу">
                  {mm(left)}
                </span>
              </div>
              <p className="mt-3 text-base font-semibold leading-snug">{session[idx].q}</p>
              {!shown ? (
                <button type="button" onClick={() => setShown(true)} className="mt-3 rounded-lg border border-border px-3 py-1.5 text-sm font-medium hover:bg-surface-2">
                  Показати відповідь
                </button>
              ) : (
                <>
                  <Answer text={session[idx].a} />
                  <div className="mt-3 flex gap-2">
                    <button type="button" onClick={() => grade("known")} className={cn(chip(false), "inline-flex items-center gap-1")}>
                      <Check className="size-4" aria-hidden="true" />
                      Відповів правильно
                    </button>
                    <button type="button" onClick={() => grade("unknown")} className={cn(chip(false), "inline-flex items-center gap-1")}>
                      <X className="size-4" aria-hidden="true" />
                      Не знав / неточно
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {session && finished && (
            <div className="rounded-lg border border-border p-4">
              <p className="text-base font-semibold">
                Результат: {Object.values(results).filter((v) => v === "known").length} з {session.length}
              </p>
              {weak.length > 0 ? (
                <p className="mt-2 text-sm">
                  Слабкі теми: {weak.map(([t, n]) => `${TOPIC_LABEL[t]} (${n})`).join(", ")}. Повторіть відповідні модулі й поверніться до питань із червоною позначкою в режимі «Список».
                </p>
              ) : (
                <p className="mt-2 text-sm">Без помилок — добрий результат. Збільшіть складність або кількість питань.</p>
              )}
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={start} className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-bg hover:opacity-90">
                  <Dices className="size-4" aria-hidden="true" />
                  Ще раз
                </button>
                <button type="button" onClick={() => setSession(null)} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm font-medium hover:bg-surface-2">
                  <RotateCcw className="size-4" aria-hidden="true" />
                  Налаштування
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

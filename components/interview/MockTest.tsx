"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Check, ClipboardCheck, Flag, Play, RotateCcw, Timer, X } from "lucide-react";
import type { Exercise } from "@/lib/exercises/types";
import { InlineText } from "@/components/interactive/InlineText";
import { PandasExerciseView, SqlExerciseView } from "@/components/mdx/lazy";
import { ExamContext } from "@/components/sandbox/ExamContext";
import { useHydrated, useProgress } from "@/lib/progress/store";
import {
  MOCK_VARIANTS,
  PASS_SCORE,
  SECTION_TITLE,
  SECTION_WEIGHT,
  drawMockTest,
  totalScore,
  type MockCatalog,
  type MockDraw,
  type MockSection,
  type MockVariant,
} from "@/lib/progress/mock-test";
import { cn } from "@/lib/utils";
import { withBase } from "@/lib/base-path";

type Phase = "idle" | "running" | "review";
interface Loaded {
  catalog: MockCatalog;
  sql: Exercise[];
  python: Exercise[];
}

const chip = (on: boolean) => cn("rounded-lg border px-3 py-1.5 text-sm", on ? "border-accent bg-accent text-bg font-semibold" : "border-border bg-surface hover:bg-surface-2");
const pct = (x: number) => `${Math.round(x * 100)}%`;
const getJson = <T,>(url: string) => fetch(withBase(url)).then((r) => (r.ok ? (r.json() as Promise<T>) : Promise.reject(new Error(String(r.status)))));

function clock(seconds: number) {
  const abs = Math.abs(seconds);
  return `${seconds < 0 ? "−" : ""}${Math.floor(abs / 60)}:${String(abs % 60).padStart(2, "0")}`;
}

/** Пробний тест Junior або Middle: питання, завдання SQL і Pandas, кейс за метриками. */
export default function MockTest() {
  const hydrated = useHydrated();
  const tried = useProgress((s) => s.exercises);
  const mockTests = useProgress((s) => s.mockTests);
  const recordMockTest = useProgress((s) => s.recordMockTest);

  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [variant, setVariant] = useState<MockVariant>("junior");
  const [phase, setPhase] = useState<Phase>("idle");
  const [test, setTest] = useState<MockDraw | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [solved, setSolved] = useState<Record<string, boolean>>({});
  const [caseText, setCaseText] = useState("");
  const [rubric, setRubric] = useState<Set<number>>(new Set());
  const [savedScore, setSavedScore] = useState<number | null>(null);
  const [startedAt, setStartedAt] = useState(0);
  const [finishedAt, setFinishedAt] = useState(0);
  const [now, setNow] = useState(0);
  const top = useRef<HTMLDivElement>(null);

  const cfg = MOCK_VARIANTS[variant];

  useEffect(() => {
    if (phase !== "running") return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [phase]);

  const report = useCallback((id: string, ok: boolean) => setSolved((s) => ({ ...s, [id]: Boolean(s[id]) || ok })), []);
  const exam = useMemo(() => ({ active: phase === "running", report }), [phase, report]);

  const start = async () => {
    setError(false);
    let data = loaded;
    if (!data) {
      setLoading(true);
      try {
        const [catalog, sql, python] = await Promise.all([getJson<MockCatalog>("/mock-test.json"), getJson<Exercise[]>("/exercises/sql.json"), getJson<Exercise[]>("/exercises/python.json")]);
        data = { catalog, sql, python };
        setLoaded(data);
      } catch {
        setError(true);
        return;
      } finally {
        setLoading(false);
      }
    }
    setTest(drawMockTest(variant, data.catalog, { sql: data.sql, python: data.python }, (id) => hydrated && Boolean(tried[id])));
    setAnswers({});
    setSolved({});
    setCaseText("");
    setRubric(new Set());
    setSavedScore(null);
    setStartedAt(Date.now());
    setNow(Date.now());
    setPhase("running");
    requestAnimationFrame(() => top.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const finish = () => {
    setFinishedAt(Date.now());
    setPhase("review");
    requestAnimationFrame(() => top.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  if (phase === "idle" || !test) {
    const history = hydrated ? mockTests : {};
    return (
      <div ref={top} className="not-prose my-8 scroll-mt-20 rounded-xl border border-border bg-surface p-5 sm:p-6">
        <p className="text-sm font-semibold">Оберіть варіант</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {(Object.keys(MOCK_VARIANTS) as MockVariant[]).map((v) => (
            <button key={v} type="button" aria-pressed={variant === v} onClick={() => setVariant(v)} className={chip(variant === v)}>
              {MOCK_VARIANTS[v].title} · {MOCK_VARIANTS[v].minutes} хв
            </button>
          ))}
        </div>
        <ul className="mt-4 space-y-1 text-sm text-muted">
          <li>15 питань з однією правильною відповіддю: SQL, Python і Pandas, статистика, метрики, Google Таблиці та BI</li>
          <li>
            3 завдання на SQL і 2 на Pandas з банку співбесід (рівні: SQL — {cfg.sqlLevels.join(", ")}; Pandas — {cfg.pandasLevels.join(", ")}), спершу ті, які ви ще не розв’язували
          </li>
          <li>Кейс за метриками: письмова відповідь і самоперевірка за критеріями після тесту</li>
        </ul>
        <p className="mt-3 text-sm">
          Вага розділів: {(Object.keys(SECTION_WEIGHT) as MockSection[]).map((k) => `${SECTION_TITLE[k].toLowerCase()} ${pct(SECTION_WEIGHT[k])}`).join(", ")}. Поріг проходження — {pct(PASS_SCORE)}.
        </p>
        <button
          type="button"
          onClick={start}
          disabled={loading}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-bg hover:opacity-90 disabled:opacity-60"
        >
          <Play className="size-4" aria-hidden="true" />
          {loading ? "Збираю варіант…" : `Почати тест ${cfg.title}`}
        </button>
        {error && <p className="mt-3 text-sm text-red-600 dark:text-red-400">Не вдалося завантажити завдання. Перевірте з’єднання і спробуйте ще раз.</p>}
        {(Object.keys(MOCK_VARIANTS) as MockVariant[]).some((v) => history[v]) && (
          <div className="mt-6 border-t border-border pt-4">
            <p className="text-sm font-semibold">Ваші результати</p>
            <ul className="mt-2 space-y-1 text-sm">
              {(Object.keys(MOCK_VARIANTS) as MockVariant[])
                .filter((v) => history[v])
                .map((v) => {
                  const h = history[v]!;
                  const last = h.attempts[h.attempts.length - 1];
                  return (
                    <li key={v}>
                      {MOCK_VARIANTS[v].title}: найкращий {pct(h.best)}, останній {pct(last?.score ?? 0)}, спроб {h.attempts.length}
                    </li>
                  );
                })}
            </ul>
          </div>
        )}
      </div>
    );
  }

  const reviewing = phase === "review";
  const elapsed = Math.round(((reviewing ? finishedAt : now) - startedAt) / 1000);
  const left = cfg.minutes * 60 - elapsed;
  const answered = test.questions.filter((q) => answers[q.id] !== undefined).length;
  const tasks = [...test.sql, ...test.pandas];
  const solvedCount = tasks.filter((t) => solved[t.id]).length;

  const sections: Record<MockSection, number> = {
    mcq: test.questions.length ? test.questions.filter((q) => answers[q.id] === q.answer).length / test.questions.length : 0,
    sql: test.sql.length ? test.sql.filter((t) => solved[t.id]).length / test.sql.length : 0,
    pandas: test.pandas.length ? test.pandas.filter((t) => solved[t.id]).length / test.pandas.length : 0,
    case: rubric.size / test.case.rubric.length,
  };
  const score = totalScore(sections);

  const save = () => {
    recordMockTest(variant, score, sections);
    setSavedScore(score);
  };

  return (
    <ExamContext.Provider value={exam}>
      <div ref={top} className="not-prose my-8 scroll-mt-20">
        <div className="sticky top-14 z-20 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface/95 px-4 py-3 backdrop-blur">
          <span className="text-sm font-semibold">Пробний тест {cfg.title}</span>
          <span className={cn("inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-mono text-base", left < 0 ? "bg-red-500/20 text-red-600 dark:text-red-400" : "bg-surface-2")} role="timer" aria-label="Залишилось часу">
            <Timer className="size-4" aria-hidden="true" />
            {clock(left)}
          </span>
          <span className="text-sm text-muted">
            Відповідей {answered} з {test.questions.length} · завдань розв’язано {solvedCount} з {tasks.length}
          </span>
          {reviewing ? (
            <button type="button" onClick={() => setPhase("idle")} className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-surface-2">
              <RotateCcw className="size-4" aria-hidden="true" />
              Новий тест
            </button>
          ) : (
            <button type="button" onClick={finish} className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-bg hover:opacity-90">
              <Flag className="size-4" aria-hidden="true" />
              Завершити тест
            </button>
          )}
        </div>
        {!reviewing && left < 0 && <p className="mt-2 text-sm text-red-600 dark:text-red-400">Час вийшов. На справжньому тесті роботу забрали б зараз — завершіть тест.</p>}

        {reviewing && (
          <section className="mt-6 rounded-xl border border-border bg-surface p-5 sm:p-6" aria-label="Результат тесту">
            <p className="text-sm font-medium text-muted">Результат{left < 0 ? ` · перевищення часу ${Math.ceil(-left / 60)} хв` : ""}</p>
            <p className="mt-1 text-3xl font-semibold">
              {pct(score)}
              <span className={cn("ml-3 text-base font-medium", score >= PASS_SCORE ? "text-emerald-700 dark:text-emerald-400" : "text-muted")}>
                {score >= PASS_SCORE ? "тест пройдено" : `до порогу ${pct(PASS_SCORE)} бракує ${Math.ceil((PASS_SCORE - score) * 100)} п. п.`}
              </span>
            </p>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {(Object.keys(SECTION_WEIGHT) as MockSection[]).map((k) => (
                <li key={k} className="text-sm">
                  <div className="flex justify-between">
                    <span>{SECTION_TITLE[k]}</span>
                    <span className="text-muted">{pct(sections[k])}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                    <div className="h-full bg-accent" style={{ width: pct(sections[k]) }} />
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm text-muted">
              Позначте виконані критерії кейсу нижче — оцінка оновиться. Збережіть спробу, щоб порівняти її з наступною у варіанті {cfg.title}.
            </p>
            <button
              type="button"
              onClick={save}
              disabled={savedScore !== null}
              className="mt-3 inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-bg hover:opacity-90 disabled:opacity-60"
            >
              <ClipboardCheck className="size-4" aria-hidden="true" />
              {savedScore !== null ? `Записано: ${pct(savedScore)}` : "Зберегти результат"}
            </button>
          </section>
        )}

        <h2 className="mt-8 text-xl font-semibold">Частина 1. Питання</h2>
        <ol className="mt-4 space-y-4">
          {test.questions.map((q, n) => {
            const chosen = answers[q.id];
            return (
              <li key={q.id} className="rounded-xl border border-border bg-surface p-5">
                <fieldset>
                  <legend className="text-base font-semibold leading-snug">
                    <span className="mr-2 text-muted">{n + 1}.</span>
                    <InlineText text={q.question} />
                  </legend>
                  <div className="mt-3 space-y-2">
                    {q.options.map((opt, i) => {
                      const right = reviewing && i === q.answer;
                      const wrong = reviewing && i === chosen && i !== q.answer;
                      return (
                        <label
                          key={i}
                          className={cn(
                            "flex items-start gap-3 rounded-lg border px-4 py-2.5 text-[0.9375rem] transition-colors",
                            !reviewing && "cursor-pointer hover:bg-surface-2",
                            !reviewing && chosen === i ? "border-accent bg-accent-soft" : "border-border",
                            right && "border-emerald-500/60 bg-emerald-500/10",
                            wrong && "border-red-500/60 bg-red-500/10",
                          )}
                        >
                          <input
                            type="radio"
                            name={q.id}
                            checked={chosen === i}
                            disabled={reviewing}
                            onChange={() => setAnswers((a) => ({ ...a, [q.id]: i }))}
                            className="mt-1 size-4 shrink-0 accent-[var(--accent)]"
                          />
                          <span className="flex-1">
                            <InlineText text={opt} />
                          </span>
                          {right && <Check className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-label="правильний варіант" />}
                          {wrong && <X className="mt-0.5 size-4 shrink-0 text-red-600 dark:text-red-400" aria-label="неправильний варіант" />}
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
                {reviewing && (
                  <div className="mt-3 text-sm leading-relaxed">
                    {chosen === undefined && <p className="font-medium text-red-600 dark:text-red-400">Немає відповіді.</p>}
                    <p>
                      <InlineText text={q.explanation} />
                    </p>
                    <p className="mt-1 text-muted">
                      Урок:{" "}
                      <Link href={q.href} className="underline underline-offset-2 hover:text-fg">
                        {q.lessonTitle}
                      </Link>
                    </p>
                  </div>
                )}
              </li>
            );
          })}
        </ol>

        <h2 className="mt-10 text-xl font-semibold">Частина 2. SQL</h2>
        <p className="mt-2 text-sm text-muted">Завдання зараховується, якщо хоча б одна перевірка під час тесту пройшла.</p>
        {test.sql.map((e) => (
          <div key={e.id}>{e.type === "sql" && <SqlExerciseView exercise={e} />}</div>
        ))}

        <h2 className="mt-10 text-xl font-semibold">Частина 3. Pandas</h2>
        {test.pandas.map((e) => (
          <div key={e.id}>{e.type === "python" && <PandasExerciseView exercise={e} />}</div>
        ))}

        <h2 className="mt-10 text-xl font-semibold">Частина 4. Кейс: {test.case.title}</h2>
        <div className="mt-4 rounded-xl border border-border bg-surface p-5">
          <p className="text-[0.9375rem] leading-relaxed">{test.case.prompt}</p>
          <label className="mt-4 block text-sm font-medium" htmlFor="mock-case-answer">
            Ваша відповідь
          </label>
          <textarea
            id="mock-case-answer"
            value={caseText}
            onChange={(e) => setCaseText(e.target.value)}
            readOnly={reviewing}
            rows={8}
            placeholder="Пишіть покроково, як відповіли б інтерв’юеру: що перевірите, що порахуєте, який висновок зробите."
            className="mt-2 w-full rounded-lg border border-border bg-bg p-3 text-[0.9375rem] leading-relaxed"
          />
          {reviewing && (
            <div className="mt-5 space-y-4 border-t border-border pt-4">
              <div>
                <p className="text-sm font-semibold">Самоперевірка: позначте, що є у вашій відповіді</p>
                <ul className="mt-2 space-y-2">
                  {test.case.rubric.map((item, i) => (
                    <li key={i}>
                      <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed">
                        <input
                          type="checkbox"
                          checked={rubric.has(i)}
                          disabled={savedScore !== null}
                          onChange={() =>
                            setRubric((r) => {
                              const next = new Set(r);
                              if (next.has(i)) next.delete(i);
                              else next.add(i);
                              return next;
                            })
                          }
                          className="mt-1 size-4 shrink-0 accent-[var(--accent)]"
                        />
                        <span>{item}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="text-sm font-semibold">Приклад сильної відповіді</p>
                <p className="mt-1 text-sm leading-relaxed">{test.case.answer}</p>
              </div>
            </div>
          )}
        </div>

        {!reviewing && (
          <button type="button" onClick={finish} className="mt-8 inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-bg hover:opacity-90">
            <Flag className="size-4" aria-hidden="true" />
            Завершити тест і переглянути результат
          </button>
        )}
      </div>
    </ExamContext.Provider>
  );
}

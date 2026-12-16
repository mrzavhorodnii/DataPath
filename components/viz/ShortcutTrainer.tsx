"use client";

import { useMemo, useState } from "react";
import { SHORTCUTS, SHORTCUT_GROUPS, type Shortcut, type ShortcutGroup } from "@/lib/excel/shortcuts";
import { cn } from "@/lib/utils";
import { VizFrame, btn, btnPrimary } from "./VizFrame";

type Platform = "win" | "mac";
type Mode = "reference" | "quiz" | "flash";

/** Детерміноване перемішування: порядок запитань однаковий під час серверного і клієнтського рендерингу. */
function shuffle<T>(items: T[], seed: number): T[] {
  const a = [...items];
  let s = seed;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) % 4294967296;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const combo = (s: Shortcut, p: Platform) => (p === "win" ? s.win : s.mac);
const keys = (text: string) => text.split(/(?<=[^+])\+(?=.)/).map((k) => k.trim());

function Keys({ text }: { text: string }) {
  if (text === "—") return <span className="text-muted">немає стандартного поєднання</span>;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {keys(text).map((k, i) => (
        <kbd key={i} className="rounded border border-border-strong bg-surface-2 px-1.5 py-0.5 font-mono text-xs shadow-[0_1px_0_var(--border-strong)]">
          {k}
        </kbd>
      ))}
    </span>
  );
}

export default function ShortcutTrainer() {
  const [platform, setPlatform] = useState<Platform>("win");
  const [mode, setMode] = useState<Mode>("reference");
  const [group, setGroup] = useState<ShortcutGroup | "all">("all");
  const [query, setQuery] = useState("");

  const available = useMemo(() => SHORTCUTS.filter((s) => combo(s, platform) !== "—"), [platform]);

  // Тренажер
  const [round, setRound] = useState(0);
  const [answer, setAnswer] = useState<string | null>(null);
  const [score, setScore] = useState({ right: 0, total: 0, streak: 0 });
  const deck = useMemo(() => shuffle(available.filter((s) => group === "all" || s.group === group), 7 + (platform === "mac" ? 1 : 0)), [available, group, platform]);
  const q = deck[round % Math.max(1, deck.length)];
  const options = useMemo(() => {
    if (!q) return [] as string[];
    const others = shuffle(
      [...new Set(available.filter((s) => s.id !== q.id).map((s) => combo(s, platform)))].filter((c) => c !== combo(q, platform)),
      round * 31 + 5,
    ).slice(0, 3);
    return shuffle([combo(q, platform), ...others], round * 17 + 3);
  }, [q, available, platform, round]);

  const pick = (opt: string) => {
    if (answer !== null || !q) return;
    setAnswer(opt);
    const ok = opt === combo(q, platform);
    setScore((s) => ({ right: s.right + (ok ? 1 : 0), total: s.total + 1, streak: ok ? s.streak + 1 : 0 }));
  };
  const next = () => {
    setAnswer(null);
    setRound((r) => r + 1);
  };

  // Картки
  const [flip, setFlip] = useState(false);

  const filtered = SHORTCUTS.filter((s) => (group === "all" || s.group === group) && (!query || `${s.action} ${s.win} ${s.mac}`.toLowerCase().includes(query.toLowerCase())));

  const tab = (id: Mode, label: string) => (
    <button key={id} type="button" role="tab" aria-selected={mode === id} onClick={() => setMode(id)} className={cn("rounded-lg border px-3 py-1.5 text-sm", mode === id ? "border-accent bg-accent/15 font-semibold" : "border-border hover:bg-surface-2")}>
      {label}
    </button>
  );

  return (
    <VizFrame title="Тренажер гарячих клавіш Excel" caption={`${SHORTCUTS.length} поєднань для Windows і Mac: довідник, тест з вибором відповіді та картки. На ноутбуках Mac функціональним клавішам може знадобитися fn.`}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Режим" className="flex gap-1.5">
          {tab("reference", "Довідник")}
          {tab("quiz", "Тест")}
          {tab("flash", "Картки")}
        </div>
        <div role="group" aria-label="Платформа" className="ml-auto flex rounded-lg border border-border p-0.5">
          {(["win", "mac"] as const).map((p) => (
            <button key={p} type="button" aria-pressed={platform === p} onClick={() => { setPlatform(p); setRound(0); setAnswer(null); }} className={cn("rounded-md px-3 py-1 text-xs font-medium", platform === p ? "bg-accent-soft text-accent" : "text-muted hover:text-fg")}>
              {p === "win" ? "Windows" : "macOS"}
            </button>
          ))}
        </div>
      </div>
      <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Група">
        {(["all", ...SHORTCUT_GROUPS] as const).map((g) => (
          <button key={g} type="button" aria-pressed={group === g} onClick={() => { setGroup(g); setRound(0); setAnswer(null); }} className={cn("rounded-full border px-2.5 py-0.5 text-xs", group === g ? "border-accent bg-accent/15 font-semibold" : "border-border hover:bg-surface-2")}>
            {g === "all" ? "Усі" : g}
          </button>
        ))}
      </div>

      {mode === "reference" && (
        <>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Пошук за дією або клавішами…" aria-label="Пошук"className="mb-3 w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm" />
          <div className="max-h-[28rem] overflow-auto rounded-lg border border-border">
            <table className="w-full border-collapse text-sm">
              <thead className="sticky top-0 bg-surface-2 text-left text-xs text-muted">
                <tr>
                  <th className="px-3 py-2 font-medium">Дія</th>
                  <th className="px-3 py-2 font-medium">{platform === "win" ? "Windows" : "macOS"}</th>
                  <th className="hidden px-3 py-2 font-medium sm:table-cell">{platform === "win" ? "macOS" : "Windows"}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => (
                  <tr key={s.id} className="border-t border-border align-top">
                    <td className="px-3 py-2">
                      {s.action}
                      {s.tip && <p className="mt-0.5 text-xs text-muted">{s.tip}</p>}
                    </td>
                    <td className="px-3 py-2">
                      <Keys text={combo(s, platform)} />
                    </td>
                    <td className="hidden px-3 py-2 sm:table-cell">
                      <Keys text={combo(s, platform === "win" ? "mac" : "win")} />
                    </td>
                  </tr>
                ))}
                {!filtered.length && (
                  <tr>
                    <td colSpan={3} className="px-3 py-4 text-center text-muted">
                      Нічого не знайдено.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {mode === "quiz" && (
        <div>
          {q ? (
            <>
              <p className="text-xs text-muted">
                Питання {(round % deck.length) + 1} з {deck.length} · правильно {score.right} з {score.total} · серія {score.streak}
              </p>
              <p className="mt-2 text-base font-semibold">Яке поєднання: «{q.action}»?</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2" role="group" aria-label="Варіанти відповіді">
                {options.map((opt) => {
                  const correct = opt === combo(q, platform);
                  const state = answer === null ? "idle" : correct ? "right" : answer === opt ? "wrong" : "idle";
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={answer !== null}
                      onClick={() => pick(opt)}
                      className={cn("rounded-lg border px-3 py-2 text-left", state === "right" && "border-emerald-500 bg-emerald-500/10", state === "wrong" && "border-rose-500 bg-rose-500/10", state === "idle" && "border-border hover:bg-surface-2 disabled:opacity-60")}
                    >
                      <Keys text={opt} />
                    </button>
                  );
                })}
              </div>
              {answer !== null && (
                <div className="mt-3" role="status">
                  <p className="text-sm font-semibold">{answer === combo(q, platform) ? "Правильно!" : `Ні, правильно — ${combo(q, platform)}.`}</p>
                  {q.tip && <p className="mt-0.5 text-sm text-muted">{q.tip}</p>}
                  <button type="button" className={cn(btnPrimary, "mt-3")} onClick={next}>
                    Наступне питання
                  </button>
                </div>
              )}
            </>
          ) : (
            <p className="text-sm text-muted">У цій групі немає поєднань для обраної платформи.</p>
          )}
        </div>
      )}

      {mode === "flash" && (
        <div>
          {q ? (
            <>
              <button type="button" onClick={() => setFlip((f) => !f)} aria-label="Перевернути картку" className="flex min-h-[9rem] w-full flex-col items-center justify-center gap-3 rounded-xl border border-border bg-surface-2 p-6 text-center">
                {flip ? (
                  <>
                    <Keys text={combo(q, platform)} />
                    {q.tip && <span className="text-xs text-muted">{q.tip}</span>}
                  </>
                ) : (
                  <span className="text-base font-semibold">{q.action}</span>
                )}
                <span className="text-xs text-muted">{flip ? "Натисніть, щоб повернутися" : "Натисніть, щоб побачити поєднання"}</span>
              </button>
              <div className="mt-3 flex gap-2">
                <button type="button" className={btn} onClick={() => { setFlip(false); setRound((r) => r + 1); }}>
                  Наступна картка
                </button>
                <span className="self-center text-xs text-muted">
                  {(round % deck.length) + 1} из {deck.length}
                </span>
              </div>
            </>
          ) : (
            <p className="text-sm text-muted">У цій групі немає поєднань для обраної платформи.</p>
          )}
        </div>
      )}
    </VizFrame>
  );
}

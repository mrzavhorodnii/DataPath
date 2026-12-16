"use client";

import { useMemo, useState } from "react";
import { SALES, computeWindow, frameError, usesFrame, windowExpression, windowSql, type Bound, type BoundKind, type Frame, type FrameUnits, type WindowConfig, type WindowFunction } from "@/lib/viz/window";
import { cn } from "@/lib/utils";
import { VizFrame, btn } from "./VizFrame";

const FUNCTION_GROUPS: { label: string; items: WindowFunction[] }[] = [
  { label: "Ранжування", items: ["ROW_NUMBER", "RANK", "DENSE_RANK", "NTILE"] },
  { label: "Зміщення", items: ["LAG", "LEAD", "FIRST_VALUE", "LAST_VALUE"] },
  { label: "Агрегати", items: ["SUM", "AVG", "COUNT", "MIN", "MAX"] },
];

const b = (kind: BoundKind, n?: number): Bound => ({ kind, n });
const PRESETS: { label: string; frame: Frame | null }[] = [
  { label: "за замовчуванням", frame: null },
  { label: "накопичувально", frame: { units: "ROWS", start: b("UNBOUNDED_PRECEDING"), end: b("CURRENT") } },
  { label: "ковзне вікно з 3", frame: { units: "ROWS", start: b("PRECEDING", 2), end: b("CURRENT") } },
  { label: "сусіди ±1", frame: { units: "ROWS", start: b("PRECEDING", 1), end: b("FOLLOWING", 1) } },
  { label: "усе вікно", frame: { units: "ROWS", start: b("UNBOUNDED_PRECEDING"), end: b("UNBOUNDED_FOLLOWING") } },
];

const START_KINDS: BoundKind[] = ["UNBOUNDED_PRECEDING", "PRECEDING", "CURRENT", "FOLLOWING"];
const END_KINDS: BoundKind[] = ["PRECEDING", "CURRENT", "FOLLOWING", "UNBOUNDED_FOLLOWING"];
const KIND_LABEL: Record<BoundKind, string> = {
  UNBOUNDED_PRECEDING: "UNBOUNDED PRECEDING",
  PRECEDING: "N PRECEDING",
  CURRENT: "CURRENT ROW",
  FOLLOWING: "N FOLLOWING",
  UNBOUNDED_FOLLOWING: "UNBOUNDED FOLLOWING",
};

const sameFrame = (a: Frame | null, c: Frame | null) => JSON.stringify(a) === JSON.stringify(c);

function BoundEditor({ label, value, kinds, onChange }: { label: string; value: Bound; kinds: BoundKind[]; onChange: (b: Bound) => void }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="text-muted">{label}</span>
      <select aria-label={label} value={value.kind} onChange={(e) => onChange({ kind: e.target.value as BoundKind, n: value.n ?? 1 })} className="rounded-md border border-border bg-surface px-1.5 py-1 font-mono text-xs">
        {kinds.map((k) => (
          <option key={k} value={k}>
            {KIND_LABEL[k]}
          </option>
        ))}
      </select>
      {(value.kind === "PRECEDING" || value.kind === "FOLLOWING") && (
        <input type="number" min={1} max={4} value={value.n ?? 1} onChange={(e) => onChange({ ...value, n: Math.min(4, Math.max(1, Number(e.target.value) || 1)) })} aria-label={`N для ${label}`} className="w-12 rounded-md border border-border bg-surface px-1.5 py-1 font-mono text-xs" />
      )}
    </span>
  );
}

const fmt = (v: number | null) => (v === null ? "NULL" : Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100));

export default function WindowFunctionVisualizer({ initial = "SUM" }: { initial?: WindowFunction }) {
  const [cfg, setCfg] = useState<WindowConfig>({
    fn: initial,
    partition: true,
    orderBy: "day",
    desc: false,
    frame: usesFrame(initial) ? PRESETS[1].frame : null,
    ntile: 3,
  });
  const [selected, setSelected] = useState(2);

  const result = useMemo(() => computeWindow(SALES, cfg), [cfg]);
  const set = (patch: Partial<WindowConfig>) => setCfg((c) => ({ ...c, ...patch }));

  const hasFrame = usesFrame(cfg.fn);
  const frame = cfg.frame ?? { units: "RANGE" as FrameUnits, start: b("UNBOUNDED_PRECEDING"), end: b("CURRENT") };
  const frameSet = new Set(result.frameOf[selected]);
  const sel = SALES[selected];
  const selPartition = result.partitionOf[selected];

  // Чи є «рівні» рядки за ключем сортування в партиції поточного рядка.
  const peers = result.order.filter((i) => result.partitionOf[i] === selPartition && SALES[i][cfg.orderBy] === sel[cfg.orderBy]);
  const hasTies = peers.length > 1;

  const explanation = (() => {
    const v = result.value[selected];
    const where = `рядок «${sel.platform}, день ${sel.day}, ${sel.amount}»`;
    if (result.error) return `Ця рамка неприпустима: ${result.error} PostgreSQL поверне помилку.`;
    switch (cfg.fn) {
      case "ROW_NUMBER":
        return `Для ${where} номер ${v}: рядки пронумеровано підряд всередині партиції в порядку сортування. Нічиїх не буває — рівним значенням дістаються різні номери.`;
      case "RANK":
        return `Для ${where} ранг ${v}. Рівні значення отримують однаковий ранг, а наступний ранг «перестрибує» через них.`;
      case "DENSE_RANK":
        return `Для ${where} щільний ранг ${v}. Рівні значення отримують однаковий ранг, і пропусків у нумерації немає.`;
      case "NTILE":
        return `NTILE(${cfg.ntile}) ділить партицію на ${cfg.ntile} приблизно рівні кошики. ${where} потрапив у кошик ${v}.`;
      case "LAG":
        return `LAG бере значення попереднього рядка партиції: ${v === null ? "попереднього рядка немає, тому NULL" : v}.`;
      case "LEAD":
        return `LEAD бере значення наступного рядка партиції: ${v === null ? "наступного рядка немає, тому NULL" : v}.`;
      default: {
        const vals = result.frameOf[selected].map((i) => SALES[i].amount);
        const list = vals.length ? vals.join(cfg.fn === "SUM" ? " + " : ", ") : "—";
        const base = `Рамка для ${where}: ${vals.length} ${vals.length === 1 ? "рядок" : vals.length >= 2 && vals.length <= 4 ? "рядки" : "рядків"} (${list}). `;
        const calc = { SUM: `SUM = ${fmt(v)}`, AVG: `AVG = ${fmt(v)}`, COUNT: `COUNT = ${fmt(v)}`, MIN: `MIN = ${fmt(v)}`, MAX: `MAX = ${fmt(v)}`, FIRST_VALUE: `FIRST_VALUE — перше значення рамки: ${fmt(v)}`, LAST_VALUE: `LAST_VALUE — останнє значення рамки: ${fmt(v)}` }[cfg.fn as "SUM"];
        return base + calc + ".";
      }
    }
  })();

  const warnings: string[] = [];
  if (cfg.fn === "LAST_VALUE" && cfg.frame === null) warnings.push("Пастка LAST_VALUE: рамка за замовчуванням закінчується на поточному рядку (і його рівних), тому «останнє значення» просто збігається з поточним. Щоб отримати останнє в партиції, задайте рамку «усе вікно».");
  if (hasFrame && frame.units === "ROWS" && hasTies) warnings.push("У поточного рядка є рівні за ключем сортування. У режимі ROWS вони обробляються по черзі, а в RANGE і GROUPS потрапляють у рамку разом. Порядок рівних рядків у PostgreSQL не визначено.");
  if (hasFrame && cfg.frame === null && hasTies) warnings.push("Рамка за замовчуванням — RANGE: рівні рядки (peers) потрапляють у неї всі одразу, тому накопичувальна сума «стрибає» відразу через кілька рядків.");

  const partitionsShown = cfg.partition ? [0, 1] : [0];
  const orderedByPartition = partitionsShown.map((p) => result.order.filter((i) => result.partitionOf[i] === p));

  return (
    <VizFrame title="Віконні функції: вікно кожного рядка" caption="Натисніть на рядок таблиці: підсвітиться її партиція, рамка (вікно) і обчислене значення. Змінюйте функцію, сортування та межі рамки.">
      <div className="grid gap-3 text-xs sm:grid-cols-2">
        <label className="flex items-center gap-2">
          <span className="w-24 text-muted">Функція</span>
          <select
            value={cfg.fn}
            onChange={(e) => {
              const fn = e.target.value as WindowFunction;
              set({ fn, frame: usesFrame(fn) ? cfg.frame ?? PRESETS[1].frame : null });
            }}
            className="rounded-md border border-border bg-surface px-2 py-1 font-mono"
          >
            {FUNCTION_GROUPS.map((g) => (
              <optgroup key={g.label} label={g.label}>
                {g.items.map((f) => (
                  <option key={f} value={f}>
                    {f === "NTILE" ? "NTILE(3)" : f}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={cfg.partition} onChange={(e) => set({ partition: e.target.checked })} className="size-4 accent-[var(--accent)]" />
          <span className="font-mono">PARTITION BY platform</span>
        </label>
        <div className="flex items-center gap-2">
          <span className="w-24 text-muted">ORDER BY</span>
          <select aria-label="ORDER BY" value={cfg.orderBy} onChange={(e) => set({ orderBy: e.target.value as "day" | "amount" })} className="rounded-md border border-border bg-surface px-2 py-1 font-mono">
            <option value="day">day (без нічиїх)</option>
            <option value="amount">amount (є нічиї)</option>
          </select>
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={cfg.desc} onChange={(e) => set({ desc: e.target.checked })} className="size-4 accent-[var(--accent)]" />
            <span className="font-mono">DESC</span>
          </label>
        </div>
      </div>

      {hasFrame && (
        <div className="mt-3 rounded-lg border border-border p-3">
          <p className="mb-2 text-xs font-semibold">Рамка вікна</p>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button key={p.label} type="button" onClick={() => set({ frame: p.frame })} aria-pressed={sameFrame(cfg.frame, p.frame)} className={cn("rounded-md border px-2 py-1 text-xs", sameFrame(cfg.frame, p.frame) ? "border-accent-border bg-accent-soft font-medium text-accent" : "border-border text-muted hover:bg-surface-2")}>
                {p.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
            <label className="flex items-center gap-1.5">
              <span className="text-muted">режим</span>
              <select value={frame.units} onChange={(e) => set({ frame: { ...frame, units: e.target.value as FrameUnits } })} className="rounded-md border border-border bg-surface px-1.5 py-1 font-mono text-xs">
                <option value="ROWS">ROWS (за рядками)</option>
                <option value="RANGE">RANGE (за значенням)</option>
                <option value="GROUPS">GROUPS (за групами рівних)</option>
              </select>
            </label>
            <BoundEditor label="від" value={frame.start} kinds={START_KINDS} onChange={(start) => set({ frame: { ...frame, start } })} />
            <BoundEditor label="до" value={frame.end} kinds={END_KINDS} onChange={(end) => set({ frame: { ...frame, end } })} />
          </div>
          {cfg.frame && frameError(cfg.frame) && (
            <p role="alert" className="mt-2 text-xs text-red-700 dark:text-red-400">
              {frameError(cfg.frame)} PostgreSQL відхилить такий запит.
            </p>
          )}
        </div>
      )}

      <pre className="mt-3 overflow-x-auto rounded-lg border border-border bg-surface-2 p-3 font-mono text-xs leading-relaxed">
        {`SELECT platform, day, amount,\n       ${windowExpression(cfg)} AS result\nFROM daily_sales;`}
      </pre>

      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {orderedByPartition.map((idxs, p) => (
          <div key={p} className={cn("overflow-hidden rounded-lg border", p === selPartition || !cfg.partition ? "border-border-strong" : "border-border opacity-60")}>
            {cfg.partition && <p className="bg-surface-2 px-2 py-1 font-mono text-[0.7rem] font-semibold">партиція: {SALES[idxs[0]].platform}</p>}
            <table className="w-full border-collapse font-mono text-xs">
              <thead>
                <tr className="bg-surface-2/60 text-left">
                  <th className="px-2 py-1">platform</th>
                  <th className="px-2 py-1">day</th>
                  <th className="px-2 py-1">amount</th>
                  <th className="px-2 py-1 text-accent">result</th>
                </tr>
              </thead>
              <tbody>
                {idxs.map((i) => {
                  const isSel = i === selected;
                  const inFrame = hasFrame && frameSet.has(i) && !result.error;
                  const tied = idxs.filter((j) => SALES[j][cfg.orderBy] === SALES[i][cfg.orderBy]).length > 1;
                  return (
                    <tr
                      key={i}
                      tabIndex={0}
                      onClick={() => setSelected(i)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelected(i);
                        }
                      }}
                      aria-selected={isSel}
                      className={cn("cursor-pointer border-t border-border outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--accent)]", inFrame && "bg-emerald-500/20", isSel && "bg-accent/25 font-semibold outline outline-2 -outline-offset-2 outline-[var(--accent)]")}
                    >
                      <td className="px-2 py-1">{SALES[i].platform}</td>
                      <td className="px-2 py-1">{SALES[i].day}</td>
                      <td className="px-2 py-1">
                        {SALES[i].amount}
                        {tied && (
                          <span className="ml-1 text-[0.65rem] text-amber-600 dark:text-amber-400" title="Рівне значення ключа сортування (peers)">
                            =
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-1 font-semibold text-accent">{fmt(result.value[i])}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ))}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-3 text-[0.7rem] text-muted">
        <span>
          <span className="mr-1 inline-block size-2.5 rounded-sm bg-accent/50 align-middle" />
          поточний рядок
        </span>
        {hasFrame && (
          <span>
            <span className="mr-1 inline-block size-2.5 rounded-sm bg-emerald-500/50 align-middle" />
            рамка поточного рядка
          </span>
        )}
        <span>
          <span className="text-amber-600 dark:text-amber-400">=</span> рівні значення ключа сортування
        </span>
      </div>

      <p className="mt-3 rounded-lg bg-surface-2 px-3 py-2 text-sm leading-relaxed" aria-live="polite">
        {explanation}
      </p>
      {warnings.map((w) => (
        <p key={w} className="mt-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm leading-relaxed">
          {w}
        </p>
      ))}

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-muted hover:text-fg">Повний запит із цими даними — скопіюйте в пісочницю</summary>
        <pre className="mt-2 overflow-x-auto rounded-lg border border-border bg-surface-2 p-3 font-mono text-xs leading-relaxed">{windowSql(cfg)}</pre>
        <button type="button" className={cn(btn, "mt-2")} onClick={() => void navigator.clipboard?.writeText(windowSql(cfg))}>
          Скопіювати
        </button>
      </details>
    </VizFrame>
  );
}

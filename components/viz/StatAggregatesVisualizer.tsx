"use client";

import { useMemo, useState } from "react";
import {
  DELIVERY_HOURS,
  SPREAD_BASE,
  TEAM_SALARIES,
  boxStats,
  contPosition,
  corr,
  corrSample,
  discIndex,
  mean,
  median,
  percentileCont,
  regression,
  shapeSample,
  stddev,
  varSamp,
  type CorrPreset,
  type ShapeKind,
} from "@/lib/viz/stat-agg";
import { cn } from "@/lib/utils";
import { VizFrame, btn } from "./VizFrame";
import { Plot, Slider, Stat, histogram } from "./stats/Plot";

type Mode = "median" | "percentile" | "shape" | "spread" | "corr";

const MEAN = "#e11d48";
const MEDIAN = "#0f766e";
const HIGHLIGHT = "#f59e0b";
const W = 640;
const PAD = { l: 8, r: 8 };

const fmt = (n: number, d = 1) => n.toLocaleString("uk-UA", { maximumFractionDigits: d });
const scaleX = (lo: number, hi: number) => (x: number) => PAD.l + ((x - lo) / (hi - lo || 1)) * (W - PAD.l - PAD.r);

function Tabs<T extends string>({ items, value, onChange, label }: { items: { id: T; title: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label={label}>
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          aria-pressed={it.id === value}
          onClick={() => onChange(it.id)}
          className={cn("rounded-lg border px-3 py-1.5 text-sm", it.id === value ? "border-accent bg-accent/15 font-semibold" : "border-border hover:bg-surface-2")}
        >
          {it.title}
        </button>
      ))}
    </div>
  );
}

/** Вертикальна позначка з підписом всередині SVG. */
function Marker({ x, y0, y1, color, label, row = 0, dash }: { x: number; y0: number; y1: number; color: string; label: string; row?: number; dash?: string }) {
  const right = x > W * 0.75;
  return (
    <g>
      <line x1={x} x2={x} y1={y0} y2={y1} stroke={color} strokeWidth={2} strokeDasharray={dash} />
      <text x={right ? x - 5 : x + 5} y={y0 + 11 + row * 14} textAnchor={right ? "end" : "start"} fontSize="12" fontWeight={600} fill={color}>
        {label}
      </text>
    </g>
  );
}

/* ---------------- Середнє проти медіани ---------------- */

function MedianMode() {
  const [director, setDirector] = useState(250);
  const [even, setEven] = useState(false);
  const values = useMemo(() => [...(even ? TEAM_SALARIES.slice(1) : TEAM_SALARIES), director].sort((a, b) => a - b), [director, even]);
  const n = values.length;
  const m = mean(values);
  const med = median(values);
  const middle = n % 2 ? [(n - 1) / 2] : [n / 2 - 1, n / 2];
  const hi = Math.max(director, 260) * 1.05;
  const sx = scaleX(0, hi);

  return (
    <VizFrame title="Середнє проти медіани" caption="Зарплати команди, тис. ₴. Пересувайте зарплату директора і стежте, який із двох показників «поїде».">
      <Slider label="Зарплата директора, тис. ₴" value={director} min={150} max={3000} step={50} onChange={setDirector} format={(v) => fmt(v, 0)} />
      <label className="mt-2 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={even} onChange={(e) => setEven(e.target.checked)} className="accent-[var(--accent)]" />
        Прибрати стажера (95): співробітників стане парна кількість
      </label>

      <svg viewBox={`0 0 ${W} 120`} className="mt-3 h-auto w-full" role="img" aria-label={`Зарплати на осі: середнє ${fmt(m)}, медіана ${fmt(med)} тис. ₴`}>
        <line x1={PAD.l} x2={W - PAD.r} y1={92} y2={92} stroke="var(--border-strong)" />
        {values.map((v, i) => (
          <circle key={i} cx={sx(v)} cy={78} r={7} fill={middle.includes(i) ? MEDIAN : "var(--accent)"} opacity={0.8} />
        ))}
        <Marker x={sx(m)} y0={8} y1={92} color={MEAN} label={`середнє ${fmt(m)}`} />
        <Marker x={sx(med)} y0={8} y1={92} color={MEDIAN} label={`медіана ${fmt(med)}`} row={1} dash="4 3" />
        <text x={PAD.l} y={112} fontSize="11" fill="var(--muted)">0</text>
        <text x={W - PAD.r} y={112} fontSize="11" fill="var(--muted)" textAnchor="end">{fmt(hi, 0)} тис. ₴</text>
      </svg>

      <p className="mt-3 text-xs text-muted">Значення за зростанням — те, що бачить медіана:</p>
      <div className="mt-1 flex flex-wrap gap-1.5 font-mono text-sm">
        {values.map((v, i) => (
          <span key={i} className={cn("rounded-md border px-2 py-0.5 tabular-nums", middle.includes(i) ? "border-transparent font-semibold text-white" : "border-border")} style={middle.includes(i) ? { background: MEDIAN } : undefined}>
            {fmt(v, 0)}
          </span>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Stat label="avg — середнє" value={fmt(m)} hint={`сума ${fmt(m * n, 0)} / ${n}`} />
        <Stat label="Медіана" value={fmt(med)} hint={n % 2 ? `${middle[0] + 1}-е із ${n} за порядком` : `середнє ${n / 2}-го і ${n / 2 + 1}-го`} />
        <Stat label="Середнє / медіана" value={fmt(m / med, 2)} hint={m / med > 1.15 ? "середнє завищене хвостом" : "майже збігаються"} />
      </div>
      <p className="mt-3 text-sm">
        Середнє складає всі значення, тож одна велика зарплата тягне його за собою. Медіані важливий лише <b>порядок</b>: директор просто стоїть останнім, і скільки б він не отримував, середина списку не змінюється.
      </p>
    </VizFrame>
  );
}

/* ---------------- Перцентиль на відсортованому списку ---------------- */

const P_PRESETS = [
  { p: 0.25, title: "Q1 (0,25)" },
  { p: 0.5, title: "Медіана (0,5)" },
  { p: 0.75, title: "Q3 (0,75)" },
  { p: 0.9, title: "p90 (0,9)" },
];

function PercentileMode() {
  const [p, setP] = useState(0.9);
  const xs = DELIVERY_HOURS;
  const n = xs.length;
  const pos = contPosition(n, p);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  const frac = pos - lo;
  const cont = percentileCont(xs, p);
  const disc = discIndex(n, p);
  const max = Math.max(...xs) * 1.1;
  const H = 246;
  const base = H - 50;
  const bw = (W - 40) / n;
  const sy = (v: number) => base - (v / max) * (base - 14);
  const cx = (i: number) => 32 + i * bw + bw / 2;

  return (
    <VizFrame title="Як знаходиться перцентиль" caption="Час доставки 10 замовлень у годинах, уже за зростанням. Оберіть частку p і подивіться, звідки беруться percentile_cont і percentile_disc.">
      <div className="mb-3 flex flex-wrap gap-1.5">
        {P_PRESETS.map((pr) => (
          <button key={pr.p} type="button" aria-pressed={Math.abs(p - pr.p) < 1e-9} onClick={() => setP(pr.p)} className={cn(btn, Math.abs(p - pr.p) < 1e-9 && "border-accent bg-accent/15")}>
            {pr.title}
          </button>
        ))}
      </div>
      <Slider label="Частка p" value={p} min={0} max={1} step={0.05} onChange={setP} format={(v) => fmt(v, 2)} />

      <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 h-auto w-full" role="img" aria-label={`percentile_cont(${fmt(p, 2)}) = ${fmt(cont)} год, percentile_disc = ${xs[disc]} год`}>
        <line x1={28} x2={W - 4} y1={base} y2={base} stroke="var(--border-strong)" />
        {xs.map((v, i) => {
          const isNeighbour = i === lo || i === hi;
          return (
            <g key={i}>
              <rect x={cx(i) - bw * 0.35} y={sy(v)} width={bw * 0.7} height={base - sy(v)} rx={3} fill={isNeighbour ? "var(--accent)" : "var(--border-strong)"} opacity={isNeighbour ? 0.85 : 0.6} />
              {i === disc && <rect x={cx(i) - bw * 0.35 - 3} y={sy(v) - 3} width={bw * 0.7 + 6} height={base - sy(v) + 6} rx={5} fill="none" stroke={HIGHLIGHT} strokeWidth={2.5} />}
              <text x={cx(i)} y={sy(v) - 6} textAnchor="middle" fontSize="11" fill="var(--fg)">{v}</text>
              <text x={cx(i)} y={base + 15} textAnchor="middle" fontSize="11" fill="var(--muted)">{i + 1}</text>
            </g>
          );
        })}
        <line x1={28} x2={W - 4} y1={sy(cont)} y2={sy(cont)} stroke={MEAN} strokeWidth={1.5} strokeDasharray="5 4" />
        <text x={30} y={sy(cont) - 4} fontSize="11" fontWeight={600} fill={MEAN}>cont = {fmt(cont)}</text>
        <polygon points={`${32 + (pos + 0.5) * bw - 6},${base + 30} ${32 + (pos + 0.5) * bw + 6},${base + 30} ${32 + (pos + 0.5) * bw},${base + 22}`} fill={MEAN} />
        <text x={28} y={H - 2} fontSize="11" fill="var(--muted)">номер за порядком ↑, трикутник — позиція p × (n − 1)</text>
      </svg>

      <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
        <li>
          Позиція: p × (n − 1) = {fmt(p, 2)} × {n - 1} = <b>{fmt(pos, 2)}</b> (відлік від нуля), тобто {frac ? <>між {lo + 1}-м і {hi + 1}-м значенням</> : <>рівно {lo + 1}-е значення</>}.
        </li>
        <li>
          <span style={{ color: MEAN }} className="font-semibold">percentile_cont</span>{" "}
          {frac ? (
            <>
              йде від {xs[lo]} до {xs[hi]} на частку {fmt(frac, 2)}: {xs[lo]} + {fmt(frac, 2)} × ({xs[hi]} − {xs[lo]}) = <b>{fmt(cont)}</b> год. Такого значення в даних може й не бути.
            </>
          ) : (
            <>
              потрапляє точно в значення: <b>{fmt(cont)}</b> год.
            </>
          )}
        </li>
        <li>
          <span style={{ color: HIGHLIGHT }} className="font-semibold">percentile_disc</span> бере перше значення, на якому набирається частка p рядків: {disc + 1} з {n} = {fmt(((disc + 1) / n) * 100, 0)}% ≥ {fmt(p * 100, 0)}%. Відповідь — <b>{xs[disc]}</b> год, реальне значення з даних.
        </li>
      </ol>
    </VizFrame>
  );
}

/* ---------------- Форма розподілу і «коробка з вусами» ---------------- */

const SHAPES: { id: ShapeKind; title: string; note: string }[] = [
  { id: "symmetric", title: "Симетричне", note: "Дзвін без хвостів: середнє і медіана майже збігаються, коробка стоїть рівно посередині, викидів немає. Тут середнє чесно описує типове значення." },
  { id: "skewed", title: "Хвіст вправо", note: "Так виглядають чеки, ціни, зарплати, час доставки: багато невеликих значень і рідкісні великі. Хвіст тягне середнє вправо, медіана лишається там, де основна маса. Верхній вус довший за нижній — це і є скіс." },
  { id: "outliers", title: "З викидами", note: "Основна маса компактна, але є кілька аномальних значень (помилки введення, оптові замовлення). Правило Тьюкі позначає їх точками за межами Q1 − 1,5 × IQR і Q3 + 1,5 × IQR. Медіана і квартилі їх майже не помічають." },
];

function ShapeMode() {
  const [kind, setKind] = useState<ShapeKind>("skewed");
  const shape = SHAPES.find((s) => s.id === kind)!;
  const view = useMemo(() => {
    const xs = shapeSample(kind);
    const lo = 0;
    const hi = Math.ceil((Math.max(...xs) * 1.05) / 10) * 10;
    const bars = histogram(xs, lo, hi, 30);
    return { xs, lo, hi, bars, yMax: Math.max(...bars.map((b) => b.h)) * 1.15, box: boxStats(xs), m: mean(xs), sd: stddev(xs) };
  }, [kind]);
  const { box } = view;
  const sx = scaleX(view.lo, view.hi);

  return (
    <VizFrame title="Форма розподілу: гістограма і «коробка з вусами»" caption="200 значень однієї з трьох форм. Зверху — гістограма (скільки значень у кожному інтервалі), знизу — ті самі дані у вигляді коробки з квартилів.">
      <Tabs items={SHAPES} value={kind} onChange={setKind} label="Форма розподілу" />
      <Plot
        xDomain={[view.lo, view.hi]}
        yMax={view.yMax}
        bars={view.bars}
        vlines={[
          { x: view.m, label: "середнє", stroke: MEAN },
          { x: box.median, label: "медіана", stroke: MEDIAN, dash: "2 3" },
        ]}
        height={200}
        label={`Гістограма: ${shape.title}. Середнє ${fmt(view.m)}, медіана ${fmt(box.median)}`}
      />
      <svg viewBox={`0 0 ${W} 70`} className="h-auto w-full" role="img" aria-label={`Коробка з вусами: Q1 ${fmt(box.q1)}, медіана ${fmt(box.median)}, Q3 ${fmt(box.q3)}, викидів ${box.outliers.length}`}>
        <line x1={sx(box.whiskerLow)} x2={sx(box.q1)} y1={30} y2={30} stroke="var(--fg)" />
        <line x1={sx(box.q3)} x2={sx(box.whiskerHigh)} y1={30} y2={30} stroke="var(--fg)" />
        <line x1={sx(box.whiskerLow)} x2={sx(box.whiskerLow)} y1={22} y2={38} stroke="var(--fg)" />
        <line x1={sx(box.whiskerHigh)} x2={sx(box.whiskerHigh)} y1={22} y2={38} stroke="var(--fg)" />
        <rect x={sx(box.q1)} y={16} width={Math.max(1, sx(box.q3) - sx(box.q1))} height={28} fill="var(--accent)" opacity={0.25} stroke="var(--accent)" />
        <line x1={sx(box.median)} x2={sx(box.median)} y1={16} y2={44} stroke={MEDIAN} strokeWidth={3} />
        {box.outliers.map((o, i) => (
          <circle key={i} cx={sx(o)} cy={30} r={4} fill="none" stroke={MEAN} strokeWidth={1.5} />
        ))}
        <text x={sx(box.q1)} y={60} fontSize="11" textAnchor="middle" fill="var(--muted)">Q1</text>
        <text x={sx(box.q3)} y={60} fontSize="11" textAnchor="middle" fill="var(--muted)">Q3</text>
      </svg>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Середнє / медіана" value={`${fmt(view.m)} / ${fmt(box.median)}`} />
        <Stat label="Q1 … Q3" value={`${fmt(box.q1)} … ${fmt(box.q3)}`} hint={`IQR = ${fmt(box.iqr)}`} />
        <Stat label="stddev" value={fmt(view.sd)} />
        <Stat label="Викидів за Тьюкі" value={String(box.outliers.length)} hint={`поза межами ${fmt(box.lowFence)} … ${fmt(box.highFence)}`} />
      </div>
      <p className="mt-3 text-sm">{shape.note}</p>
      <p className="mt-1 text-xs text-muted">Коробка — середина даних від Q1 до Q3 (половина всіх значень), лінія всередині — медіана, вуса тягнуться до крайніх значень у межах 1,5 × IQR, кружечки — викиди.</p>
    </VizFrame>
  );
}

/* ---------------- Розкид: дисперсія і стандартне відхилення ---------------- */

function SpreadMode() {
  const [k, setK] = useState(1);
  const xs = SPREAD_BASE.map((d) => Math.round((100 + k * d) * 10) / 10);
  const m = mean(xs);
  const v = varSamp(xs);
  const sd = Math.sqrt(v);
  const sx = scaleX(55, 145);
  const sumSq = xs.reduce((s, x) => s + (x - m) ** 2, 0);

  return (
    <VizFrame title="Розкид: звідки береться стандартне відхилення" caption="П’ять денних чеків із середнім 100 ₴. Повзунок розтягує їх від середнього — середнє не змінюється, а розкид зростає.">
      <Slider label="Наскільки чеки розкидані" value={k} min={0} max={3} step={0.1} onChange={setK} format={(x) => `× ${fmt(x)}`} />
      <svg viewBox={`0 0 ${W} 90`} className="mt-3 h-auto w-full" role="img" aria-label={`П’ять значень, середнє ${fmt(m)}, стандартне відхилення ${fmt(sd)}`}>
        <rect x={sx(Math.max(55, m - sd))} y={14} width={Math.max(0, sx(Math.min(145, m + sd)) - sx(Math.max(55, m - sd)))} height={46} fill={MEAN} opacity={0.1} />
        <line x1={PAD.l} x2={W - PAD.r} y1={60} y2={60} stroke="var(--border-strong)" />
        {xs.map((x, i) => (
          <g key={i}>
            <line x1={sx(m)} x2={sx(x)} y1={48 - i * 6} y2={48 - i * 6} stroke="var(--accent)" strokeWidth={1.5} opacity={0.6} />
            <circle cx={sx(x)} cy={48 - i * 6} r={5} fill="var(--accent)" />
          </g>
        ))}
        <line x1={sx(m)} x2={sx(m)} y1={8} y2={60} stroke={MEAN} strokeWidth={2} />
        <text x={sx(m) + 5} y={12} fontSize="11" fontWeight={600} fill={MEAN}>середнє {fmt(m)}</text>
        {[60, 80, 100, 120, 140].map((t) => (
          <text key={t} x={sx(t)} y={76} fontSize="11" textAnchor="middle" fill="var(--muted)">{t}</text>
        ))}
      </svg>
      <p className="text-xs text-muted">Рожева смуга — середнє ± одне стандартне відхилення, лінії — відхилення кожного чека від середнього.</p>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[22rem] text-sm tabular-nums">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted">
              <th className="py-1 pr-3 font-medium">Чек x</th>
              <th className="py-1 pr-3 font-medium">x − середнє</th>
              <th className="py-1 font-medium">(x − середнє)²</th>
            </tr>
          </thead>
          <tbody className="font-mono">
            {xs.map((x, i) => (
              <tr key={i} className="border-b border-border/60">
                <td className="py-1 pr-3">{fmt(x)}</td>
                <td className="py-1 pr-3">{fmt(x - m)}</td>
                <td className="py-1">{fmt((x - m) ** 2)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={2} className="pt-2 pr-3 text-muted">Сума квадратів</td>
              <td className="pt-2 font-mono font-semibold">{fmt(sumSq)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Stat label="variance = сума квадратів / (n − 1)" value={`${fmt(sumSq)} / ${xs.length - 1} = ${fmt(v)}`} hint="у квадратних гривнях — для читання незручно" />
        <Stat label="stddev = √variance" value={`√${fmt(v)} = ${fmt(sd)} ₴`} hint="в тих самих одиницях, що й чеки" />
      </div>
      <p className="mt-3 text-sm">
        Відхилення підносять до квадрата, щоб плюси й мінуси не знищили одне одного (їхня звичайна сума завжди дорівнює нулю). Корінь наприкінці повертає гривні. Грубо: stddev — «наскільки в середньому значення відходять від середнього».
      </p>
    </VizFrame>
  );
}

/* ---------------- Кореляція ---------------- */

const CORR_PRESETS: { id: CorrPreset; title: string }[] = [
  { id: "linear", title: "Пряма лінія" },
  { id: "curve", title: "Дзвін" },
  { id: "outlier", title: "Одна віддалена точка" },
];

function strengthLabel(r: number | null): string {
  if (r === null) return "не визначена";
  const a = Math.abs(r);
  const dir = r > 0 ? "пряма" : "обернена";
  if (a < 0.1) return "зв’язку немає";
  if (a < 0.3) return `слабка ${dir}`;
  if (a < 0.7) return `помірна ${dir}`;
  return `сильна ${dir}`;
}

function CorrMode() {
  const [preset, setPreset] = useState<CorrPreset>("linear");
  const [strength, setStrength] = useState(0.8);
  const [dropOutlier, setDropOutlier] = useState(false);
  const data = useMemo(() => {
    const d = corrSample(preset, strength);
    return preset === "outlier" && dropOutlier ? { x: d.x.slice(0, -1), y: d.y.slice(0, -1) } : d;
  }, [preset, strength, dropOutlier]);
  const r = corr(data.y, data.x);
  const reg = regression(data.y, data.x);
  const H = 260;
  const xMax = Math.max(100, ...data.x) * 1.05;
  const yMin = Math.min(0, ...data.y);
  const yMax = Math.max(100, ...data.y) * 1.05;
  const sx = (x: number) => 30 + (x / xMax) * (W - 40);
  const sy = (y: number) => H - 24 - ((y - yMin) / (yMax - yMin)) * (H - 40);

  const notes: Record<CorrPreset, string> = {
    linear: "Пересувайте силу зв’язку: за +1 точки лежать на зростаючій прямій, за −1 — на спадній, за 0 — безформна хмара. corr показує, наскільки точки притиснуті до прямої, а regr_slope — її нахил.",
    curve: "Залежність очевидна, але вона не пряма: спочатку y зростає, потім спадає. Половинки гасять одна одну, і corr близька до нуля. Нуль означає «немає лінійного зв’язку», а не «немає зв’язку» — тому на точки дивляться очима.",
    outlier: "40 точок — хмара без жодного зв’язку, але одна віддалена точка тягне пряму за собою і дає помітну кореляцію. Приберіть її і порівняйте. Перед висновками перевіряйте дані на викиди.",
  };

  return (
    <VizFrame title="Кореляція і лінія регресії" caption="Кожна точка — пара значень (x, y), наприклад витрати на рекламу за день і кліки. Лінія — regr_slope(y, x) · x + regr_intercept(y, x).">
      <Tabs
        items={CORR_PRESETS}
        value={preset}
        onChange={(v) => {
          setPreset(v);
          setDropOutlier(false);
        }}
        label="Набір точок"
      />
      {preset === "linear" && <Slider label="Сила зв’язку (задаємо)" value={strength} min={-1} max={1} step={0.1} onChange={setStrength} format={(v) => fmt(v)} />}
      {preset === "outlier" && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={dropOutlier} onChange={(e) => setDropOutlier(e.target.checked)} className="accent-[var(--accent)]" />
          Прибрати віддалену точку
        </label>
      )}

      <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 h-auto w-full" role="img" aria-label={`Діаграма розсіювання, corr = ${r === null ? "NULL" : fmt(r, 2)}`}>
        <line x1={30} x2={W - 6} y1={H - 24} y2={H - 24} stroke="var(--border-strong)" />
        <line x1={30} x2={30} y1={10} y2={H - 24} stroke="var(--border-strong)" />
        <text x={W - 6} y={H - 6} textAnchor="end" fontSize="11" fill="var(--muted)">x</text>
        <text x={18} y={18} fontSize="11" fill="var(--muted)">y</text>
        <defs>
          <clipPath id="corr-plot">
            <rect x={30} y={10} width={W - 36} height={H - 34} />
          </clipPath>
        </defs>
        <line
          x1={sx(0)}
          x2={sx(xMax)}
          y1={sy(reg.intercept)}
          y2={sy(reg.slope * xMax + reg.intercept)}
          stroke={MEAN}
          strokeWidth={2}
          clipPath="url(#corr-plot)"
        />
        {data.x.map((x, i) => (
          <circle key={i} cx={sx(x)} cy={sy(data.y[i])} r={4.5} fill="var(--accent)" opacity={0.75} />
        ))}
      </svg>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="corr(y, x)" value={r === null ? "NULL" : fmt(r, 2)} hint={strengthLabel(r)} />
        <Stat label="regr_slope(y, x)" value={fmt(reg.slope, 2)} hint="на скільки зростає y при x + 1" />
        <Stat label="regr_intercept(y, x)" value={fmt(reg.intercept, 1)} hint="y при x = 0" />
        <Stat label="Точок" value={String(data.x.length)} />
      </div>
      <p className="mt-3 text-sm">{notes[preset]}</p>
    </VizFrame>
  );
}

export default function StatAggregatesVisualizer({ mode = "median" }: { mode?: Mode }) {
  switch (mode) {
    case "percentile":
      return <PercentileMode />;
    case "shape":
      return <ShapeMode />;
    case "spread":
      return <SpreadMode />;
    case "corr":
      return <CorrMode />;
    default:
      return <MedianMode />;
  }
}

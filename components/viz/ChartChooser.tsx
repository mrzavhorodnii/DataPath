"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { VizFrame, btn } from "./VizFrame";

type Chart = "bar" | "column" | "line" | "area" | "stacked100" | "donut" | "scatter" | "histogram" | "box" | "heatmap" | "waterfall" | "treemap" | "bullet" | "table";

const S = { stroke: "currentColor", fill: "none", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const F = { fill: "currentColor", opacity: 0.7 };

const ICONS: Record<Chart, ReactNode> = {
  bar: (
    <>
      <rect x="4" y="6" width="34" height="7" {...F} />
      <rect x="4" y="18" width="24" height="7" {...F} />
      <rect x="4" y="30" width="14" height="7" {...F} />
    </>
  ),
  column: (
    <>
      <rect x="6" y="22" width="9" height="18" {...F} />
      <rect x="19" y="10" width="9" height="30" {...F} />
      <rect x="32" y="28" width="9" height="12" {...F} />
    </>
  ),
  line: <polyline points="4,34 14,22 24,28 34,12 44,16" {...S} />,
  area: <polygon points="4,40 4,30 14,20 24,26 34,10 44,16 44,40" {...F} />,
  stacked100: (
    <>
      <rect x="6" y="6" width="9" height="34" fill="currentColor" opacity="0.25" />
      <rect x="6" y="22" width="9" height="18" {...F} />
      <rect x="19" y="6" width="9" height="34" fill="currentColor" opacity="0.25" />
      <rect x="19" y="14" width="9" height="26" {...F} />
      <rect x="32" y="6" width="9" height="34" fill="currentColor" opacity="0.25" />
      <rect x="32" y="30" width="9" height="10" {...F} />
    </>
  ),
  donut: (
    <>
      <circle cx="24" cy="24" r="14" {...S} opacity="0.35" />
      <path d="M24 10 A14 14 0 0 1 38 24" {...S} />
    </>
  ),
  scatter: (
    <>
      <circle cx="10" cy="34" r="2.5" {...F} />
      <circle cx="18" cy="28" r="2.5" {...F} />
      <circle cx="24" cy="30" r="2.5" {...F} />
      <circle cx="30" cy="18" r="2.5" {...F} />
      <circle cx="38" cy="12" r="2.5" {...F} />
    </>
  ),
  histogram: (
    <>
      <rect x="4" y="30" width="7" height="10" {...F} />
      <rect x="12" y="18" width="7" height="22" {...F} />
      <rect x="20" y="8" width="7" height="32" {...F} />
      <rect x="28" y="20" width="7" height="20" {...F} />
      <rect x="36" y="32" width="7" height="8" {...F} />
    </>
  ),
  box: (
    <>
      <rect x="14" y="14" width="20" height="16" {...S} />
      <line x1="14" y1="22" x2="34" y2="22" {...S} />
      <line x1="24" y1="6" x2="24" y2="14" {...S} />
      <line x1="24" y1="30" x2="24" y2="42" {...S} />
    </>
  ),
  heatmap: (
    <>
      {[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => <rect key={`${r}${c}`} x={6 + c * 13} y={6 + r * 13} width="11" height="11" fill="currentColor" opacity={0.15 + ((r * 3 + c * 5) % 7) * 0.12} />))}
    </>
  ),
  waterfall: (
    <>
      <rect x="4" y="18" width="7" height="22" {...F} />
      <rect x="13" y="10" width="7" height="8" fill="currentColor" opacity="0.45" />
      <rect x="22" y="10" width="7" height="12" fill="currentColor" opacity="0.25" />
      <rect x="31" y="6" width="7" height="16" fill="currentColor" opacity="0.45" />
      <rect x="40" y="6" width="5" height="34" {...F} />
    </>
  ),
  treemap: (
    <>
      <rect x="4" y="4" width="24" height="40" fill="currentColor" opacity="0.6" />
      <rect x="30" y="4" width="14" height="22" fill="currentColor" opacity="0.4" />
      <rect x="30" y="28" width="14" height="16" fill="currentColor" opacity="0.25" />
    </>
  ),
  bullet: (
    <>
      <rect x="4" y="16" width="40" height="16" fill="currentColor" opacity="0.18" />
      <rect x="4" y="21" width="28" height="6" {...F} />
      <line x1="38" y1="14" x2="38" y2="34" {...S} />
    </>
  ),
  table: (
    <>
      <rect x="4" y="8" width="40" height="32" {...S} />
      <line x1="4" y1="18" x2="44" y2="18" {...S} />
      <line x1="18" y1="8" x2="18" y2="40" {...S} />
    </>
  ),
};

interface Rec {
  chart: Chart;
  name: string;
  why: string;
  avoid?: string;
}

const REC: Record<string, Rec[]> = {
  "compare-few": [
    { chart: "column", name: "Стовпчаста діаграма", why: "Довжину стовпця читають точно; вісь значень починається з нуля.", avoid: "3D, обрізана вісь." },
    { chart: "bullet", name: "Bullet-графік (факт проти плану)", why: "Порівнює факт із ціллю та діапазонами «погано / нормально / добре»." },
  ],
  "compare-many": [
    { chart: "bar", name: "Лінійчата (горизонтальна) діаграма з сортуванням", why: "Довгі назви читаються зліва; відсортуйте за значенням і залиште топ-N.", avoid: "Кругова діаграма на 10+ секторів." },
    { chart: "heatmap", name: "Теплова карта", why: "Порівняння одразу за двома вимірами (категорія × місяць)." },
  ],
  trend: [
    { chart: "line", name: "Лінійний графік", why: "Час іде зліва направо; видно форму динаміки та сезонність.", avoid: "Стовпці при сотнях точок." },
    { chart: "area", name: "Діаграма з областями", why: "Підкреслює обсяг; доречна для накопичувальних величин і складу в часі." },
    { chart: "waterfall", name: "Водоспад", why: "Показує, із чого складається зміна між двома значеннями." },
  ],
  composition: [
    { chart: "stacked100", name: "Нормовані стовпці з накопиченням", why: "Порівнює структуру між групами; частки читаються краще, ніж кути." },
    { chart: "treemap", name: "Деревоподібна карта", why: "Ієрархія і вага: багато категорій, видно головну частину." },
    { chart: "donut", name: "Кільцева діаграма (2–4 частки)", why: "Лише для 2–4 часток одного цілого.", avoid: "Більше 5 секторів." },
  ],
  distribution: [
    { chart: "histogram", name: "Гістограма", why: "Форма розподілу: скошеність, кілька піків, викиди." },
    { chart: "box", name: "Ящик із вусами", why: "Медіана, квартилі й викиди для кількох груп одночасно." },
  ],
  relation: [
    { chart: "scatter", name: "Точкова діаграма", why: "Зв’язок двох числових величин; третій вимір — колір або розмір.", avoid: "Висновок про причинність без перевірки." },
    { chart: "heatmap", name: "Теплова карта кореляцій", why: "Багато пар величин одночасно." },
  ],
  detail: [{ chart: "table", name: "Таблиця або матриця", why: "Коли потрібні точні числа, а не форма." }],
};

type Goal = "compare" | "trend" | "composition" | "distribution" | "relation" | "detail";

const GOALS: { id: Goal; label: string; q: string }[] = [
  { id: "compare", label: "Порівняти значення", q: "Яка платформа приносить більше виручки?" },
  { id: "trend", label: "Показати динаміку", q: "Як змінювалась виручка за місяцями?" },
  { id: "composition", label: "Показати склад", q: "Із чого складається виручка?" },
  { id: "distribution", label: "Показати розподіл", q: "Як розподілені суми замовлень?" },
  { id: "relation", label: "Показати зв’язок", q: "Чи впливає знижка на суму замовлення?" },
  { id: "detail", label: "Отримати точні числа", q: "Потрібен список для звірки з бухгалтерією." },
];

/** Майстер «який графік обрати»: мета → уточнення → рекомендації. */
export default function ChartChooser() {
  const [goal, setGoal] = useState<Goal | null>(null);
  const [many, setMany] = useState<boolean | null>(null);

  const key = goal === "compare" ? (many === null ? null : many ? "compare-many" : "compare-few") : goal;
  const recs = key ? REC[key] : null;

  return (
    <VizFrame title="Який графік обрати" caption="Спочатку сформулюйте запитання, потім обирайте візуал. Відповідьте на одне-два запитання й отримайте рекомендацію.">
      <p className="mb-1 text-xs font-semibold">1. Що ви хочете показати?</p>
      <div className="flex flex-wrap gap-1.5">
        {GOALS.map((g) => (
          <button key={g.id} type="button" aria-pressed={goal === g.id} onClick={() => { setGoal(g.id); setMany(null); }} className={cn("rounded-lg border px-2.5 py-1 text-xs", goal === g.id ? "border-accent bg-accent/15 font-semibold" : "border-border hover:bg-surface-2")}>
            {g.label}
          </button>
        ))}
      </div>
      {goal && <p className="mt-1 text-xs text-muted">Приклад запитання: {GOALS.find((g) => g.id === goal)?.q}</p>}

      {goal === "compare" && (
        <div className="mt-3">
          <p className="mb-1 text-xs font-semibold">2. Скільки категорій порівнюємо?</p>
          <div className="flex gap-1.5">
            {(
              [
                [false, "До 7"],
                [true, "Більше 7"],
              ] as const
            ).map(([v, label]) => (
              <button key={label} type="button" aria-pressed={many === v} onClick={() => setMany(v)} className={cn("rounded-lg border px-2.5 py-1 text-xs", many === v ? "border-accent bg-accent/15 font-semibold" : "border-border hover:bg-surface-2")}>
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {recs && (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {recs.map((r) => (
            <div key={r.name} className="rounded-lg border border-border p-3">
              <div className="flex items-center gap-3">
                <svg viewBox="0 0 48 48" className="size-12 shrink-0 text-accent" role="img" aria-label={r.name}>
                  {ICONS[r.chart]}
                </svg>
                <p className="text-sm font-semibold">{r.name}</p>
              </div>
              <p className="mt-2 text-sm">{r.why}</p>
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 text-xs">
                {r.avoid && (
                  <>
                    <dt className="font-semibold text-muted">Уникайте</dt>
                    <dd>{r.avoid}</dd>
                  </>
                )}
              </dl>
            </div>
          ))}
        </div>
      )}
      {(goal || many !== null) && (
        <button type="button" className={cn(btn, "mt-3")} onClick={() => { setGoal(null); setMany(null); }}>
          Почати заново
        </button>
      )}
    </VizFrame>
  );
}

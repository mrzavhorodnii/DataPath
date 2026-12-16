"use client";

import { useState } from "react";
import data from "@/data/metrics/drop-case.json";
import { cn } from "@/lib/utils";
import { VizFrame, btn, btnPrimary } from "./VizFrame";
import { Plot } from "./stats/Plot";

interface Seg {
  name: string;
  a: number;
  b: number;
  delta: number;
  pct: number;
}

const D = data as unknown as {
  revA: number; revB: number; ordersA: number; ordersB: number; aovA: number; aovB: number;
  series: { m: string; rev: number }[];
  segments: Record<"platform" | "category" | "channel" | "country", Seg[]>;
  spendA: number; spendB: number; newUsersA: number; newUsersB: number; cancelA: number; cancelB: number; daysInJune: number;
  yoyA: number; yoyB: number;
  drill: { name: string; rows: { m: string; rev: number; orders: number }[] };
};

const fmt = (n: number) => Math.round(n).toLocaleString("uk-UA");
const pct = (n: number) => `${n > 0 ? "+" : ""}${n.toFixed(1)}%`;
const drop = D.revA - D.revB;

type CheckId = "data" | "season" | "decomp" | "platform" | "category" | "channel" | "country" | "marketing" | "drill" | "external";

const CHECKS: { id: CheckId; step: string; title: string }[] = [
  { id: "data", step: "1. Дані", title: "Перевірити дані: чи немає пропусків і збоїв обліку" },
  { id: "season", step: "2. Сезонність", title: "Порівняти з минулим роком і сезонним ритмом" },
  { id: "decomp", step: "3. Розкладання", title: "Розкласти виручку: замовлення × середній чек" },
  { id: "platform", step: "4. Сегменти", title: "Розрізати за платформами" },
  { id: "category", step: "4. Сегменти", title: "Розрізати за категоріями" },
  { id: "channel", step: "4. Сегменти", title: "Розрізати за каналами залучення" },
  { id: "country", step: "4. Сегменти", title: "Розрізати за країнами" },
  { id: "marketing", step: "5. Приплив", title: "Подивитися на маркетинг і нових користувачів" },
  { id: "drill", step: "6. Поглиблення", title: "Поглибитися: платформа × категорія" },
  { id: "external", step: "7. Зовнішнє", title: "Зовнішні фактори та зміни продукту" },
];

const FINDINGS: Record<CheckId, string> = {
  data: "Дані в порядку: замовлення є за всі 30 днів червня, частка скасувань не зросла (8,3% → 7,3%). Це не збій обліку.",
  season: "Минулорічний ритм не пояснює падіння: у 2024 році червень був на 2% вищим за травень, а порівняно з червнем 2024 року виручка зросла на 56%. Падіння — не сезонність і не тренд.",
  decomp: "Падіння подвійне: замовлень на 11,1% менше, а середній чек на 4,2% нижчий. Основна частина — замовлення.",
  platform: "Головний «підозрюваний» — Android: −34,5% (−1,37 млн ₴, 81% усього падіння). iOS навіть зріс на 4%.",
  category: "Падіння переважно в «Електроніці» (−1,07 млн ₴, 63% падіння) та «Одязі» (−0,58 млн ₴); «Спорт» і «Дітям» зросли.",
  channel: "За каналами залучення просіли майже всі: платні та партнерський −24…−26%, органіка −15%, а email і referral тримаються. Відмінності помірні: на тлі платформи канал — не головна вісь.",
  country: "Картина за країнами змішана: Молдова і Литва просіли вдвічі, але їхня частка у виручці мала; Україна (−14%) — просто повторює загальну динаміку.",
  marketing: "Приплив не погіршився: маркетингові витрати зросли на 5%, нових користувачів на 13% більше. Це не проблема трафіку.",
  drill: "Ключова знахідка: «Електроніка» на Android — виручка −45%, кількість замовлень 124 → 67 (−46%). Одна пара платформа × категорія дає 46% усього падіння.",
  external: "У даних цього не видно. Потрібно запитати в команд: чи були релізи Android-застосунку, збої оплати, зміни цін або наявності електроніки, акції конкурентів у травні. Це гіпотези для перевірки, а не висновок.",
};

const OPTIONS = [
  { id: "a", text: "Структурне погіршення бізнесу: попит падає за всіма напрямами.", right: false, why: "Проти цього: YoY +56%, iOS і кілька категорій ростуть. Падіння локальне." },
  { id: "b", text: "Сезонність: щороку в червні виручка падає.", right: false, why: "У 2024 році червень був вищим за травень; сезонний ритм не пояснює −15%." },
  { id: "c", text: "Падіння зосереджене в парі Android × «Електроніка» (близько половини падіння): замовлень там стало вдвічі менше. Це потрібно розбирати з командою Android і категорій, решта схожа на норму.", right: true, why: "Локалізація падіння — головний результат аналізу. Причину (реліз, збій платежу, наявність) підтверджують поза даними." },
  { id: "d", text: "Проблема в рекламі: впав приплив користувачів.", right: false, why: "Витрати на рекламу зросли на 5%, нових користувачів стало більше." },
];

function SegTable({ rows }: { rows: Seg[] }) {
  const total = drop || 1;
  return (
    <table className="mt-2 w-full border-collapse text-xs">
      <thead>
        <tr className="text-left text-muted">
          <th className="border-b border-border py-1 pr-2 font-medium">Сегмент</th>
          <th className="border-b border-border py-1 pr-2 text-right font-medium">Травень, ₴</th>
          <th className="border-b border-border py-1 pr-2 text-right font-medium">Червень, ₴</th>
          <th className="border-b border-border py-1 pr-2 text-right font-medium">Δ, ₴</th>
          <th className="border-b border-border py-1 text-right font-medium">Δ, %</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.name}>
            <td className="border-b border-border py-1 pr-2">{r.name}</td>
            <td className="border-b border-border py-1 pr-2 text-right font-mono tabular-nums">{fmt(r.a)}</td>
            <td className="border-b border-border py-1 pr-2 text-right font-mono tabular-nums">{fmt(r.b)}</td>
            <td className="border-b border-border py-1 pr-2 text-right font-mono tabular-nums">
              {fmt(r.delta)}
              {r.delta < 0 && <span className="ml-1 text-muted">({Math.round((-r.delta / total) * 100)}% падіння)</span>}
            </td>
            <td className={cn("border-b border-border py-1 text-right font-mono tabular-nums", r.pct < -10 ? "text-rose-700 dark:text-rose-400" : r.pct > 0 ? "text-emerald-700 dark:text-emerald-400" : "")}>{pct(r.pct)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Result({ id }: { id: CheckId }) {
  switch (id) {
    case "data":
      return <p className="mt-2 text-sm text-muted">Днів із замовленнями в червні: {D.daysInJune} з 30. Частка скасувань: травень {D.cancelA}%, червень {D.cancelB}%.</p>;
    case "season": {
      const rows = D.series.slice(-18);
      const max = Math.max(...rows.map((r) => r.rev));
      return (
        <div className="mt-2">
          <Plot
            xDomain={[0, rows.length - 1]}
            yMax={max * 1.1}
            lines={[{ pts: rows.map((r, i) => [i, r.rev] as [number, number]) }]}
            vlines={[{ x: rows.findIndex((r) => r.m === "2025-06"), stroke: "#e11d48", label: "червень 2025" }]}
            fmtX={(i) => rows[Math.round(i)]?.m.slice(2) ?? ""}
            height={150}
            label="Виручка за місяцями"
          />
          <p className="text-xs text-muted">YoY: травень {pct(D.yoyA)}, червень {pct(D.yoyB)} до того самого місяця 2024 року.</p>
        </div>
      );
    }
    case "decomp":
      return (
        <table className="mt-2 w-full text-xs">
          <tbody>
            <tr><td className="py-0.5">Виручка</td><td className="font-mono">{fmt(D.revA)} → {fmt(D.revB)} ({pct((D.revB / D.revA - 1) * 100)})</td></tr>
            <tr><td className="py-0.5">Замовлень</td><td className="font-mono">{fmt(D.ordersA)} → {fmt(D.ordersB)} ({pct((D.ordersB / D.ordersA - 1) * 100)})</td></tr>
            <tr><td className="py-0.5">Середній чек</td><td className="font-mono">{fmt(D.aovA)} → {fmt(D.aovB)} ({pct((D.aovB / D.aovA - 1) * 100)})</td></tr>
          </tbody>
        </table>
      );
    case "platform":
    case "category":
    case "channel":
    case "country":
      return <SegTable rows={D.segments[id]} />;
    case "marketing":
      return (
        <table className="mt-2 w-full text-xs">
          <tbody>
            <tr><td className="py-0.5">Витрати на рекламу</td><td className="font-mono">{fmt(D.spendA)} → {fmt(D.spendB)} ({pct((D.spendB / D.spendA - 1) * 100)})</td></tr>
            <tr><td className="py-0.5">Нових користувачів</td><td className="font-mono">{D.newUsersA} → {D.newUsersB} ({pct((D.newUsersB / D.newUsersA - 1) * 100)})</td></tr>
          </tbody>
        </table>
      );
    case "drill":
      return (
        <table className="mt-2 w-full text-xs">
          <thead><tr className="text-left text-muted"><th className="py-0.5 font-medium">Місяць</th><th className="text-right font-medium">Виручка, ₴</th><th className="text-right font-medium">Замовлень</th></tr></thead>
          <tbody>
            {D.drill.rows.map((r) => (
              <tr key={r.m}><td className="py-0.5">{r.m}</td><td className="text-right font-mono">{fmt(r.rev)}</td><td className="text-right font-mono">{r.orders}</td></tr>
            ))}
          </tbody>
        </table>
      );
    default:
      return null;
  }
}

/** Інтерактивний кейс «Виручка впала на 15% — знайди чому»: перевірки за алгоритмом і підсумковий діагноз. */
export default function DropCase() {
  const [done, setDone] = useState<CheckId[]>([]);
  const [open, setOpen] = useState<CheckId | null>(null);
  const [answer, setAnswer] = useState<string | null>(null);

  const run = (id: CheckId) => {
    setOpen(id);
    setDone((d) => (d.includes(id) ? d : [...d, id]));
  };
  const reset = () => {
    setDone([]);
    setOpen(null);
    setAnswer(null);
  };
  const picked = OPTIONS.find((o) => o.id === answer);

  return (
    <VizFrame title="Кейс: виручка впала на 15% — знайди чому" caption={`ShopFlow: виручка червня 2025 — ${fmt(D.revB)} ₴ проти ${fmt(D.revA)} ₴ у травні (−${((drop / D.revA) * 100).toFixed(1)}%, −${fmt(drop)} ₴). Проводьте перевірки в будь-якому порядку й ставте діагноз.`}>
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <ul className="space-y-1.5" aria-label="Перевірки">
          {CHECKS.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => run(c.id)} className={cn("w-full rounded-lg border px-3 py-2 text-left text-sm", open === c.id ? "border-accent bg-accent/15" : "border-border hover:bg-surface-2")}>
                <span className="mr-2 text-xs text-muted">{c.step}</span>
                {c.title}
                {done.includes(c.id) && <span className="ml-2 text-xs text-muted">✓</span>}
              </button>
            </li>
          ))}
        </ul>
        <div className="rounded-lg border border-border bg-surface-2 p-3" aria-live="polite">
          {open ? (
            <>
              <p className="text-sm font-semibold">{CHECKS.find((c) => c.id === open)!.title}</p>
              <Result id={open} />
              <p className="mt-3 text-sm">
                <span className="font-semibold">Висновок. </span>
                {FINDINGS[open]}
              </p>
            </>
          ) : (
            <p className="text-sm text-muted">Оберіть перевірку ліворуч. Добрий порядок: дані → сезонність → розкладання → сегменти → приплив → поглиблення → зовнішні фактори.</p>
          )}
        </div>
      </div>

      <div className="mt-4">
        <p className="text-sm font-semibold">Ваш діагноз ({done.length} з {CHECKS.length} перевірок виконано)</p>
        <ul className="mt-2 space-y-1.5">
          {OPTIONS.map((o) => (
            <li key={o.id}>
              <button type="button" onClick={() => setAnswer(o.id)} aria-pressed={answer === o.id} className={cn("w-full rounded-lg border px-3 py-2 text-left text-sm", answer === o.id ? (o.right ? "border-emerald-500/70 bg-emerald-500/10" : "border-rose-500/70 bg-rose-500/10") : "border-border hover:bg-surface-2")}>
                {o.text}
              </button>
            </li>
          ))}
        </ul>
        {picked && (
          <p className="mt-2 text-sm" role="status">
            <span className="font-semibold">{picked.right ? "Правильно. " : "Не зовсім. "}</span>
            {picked.why}
            {!picked.right && done.length < 6 && " Спробуйте провести більше перевірок, перш ніж вирішувати."}
          </p>
        )}
        <div className="mt-3 flex gap-2">
          <button type="button" className={btn} onClick={reset}>
            Почати заново
          </button>
          {answer && !picked?.right && (
            <button type="button" className={btnPrimary} onClick={() => setAnswer(null)}>
              Обрати інший діагноз
            </button>
          )}
        </div>
      </div>
    </VizFrame>
  );
}

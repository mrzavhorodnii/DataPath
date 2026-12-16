"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { VizFrame, btn } from "./VizFrame";
import { Slider, Stat } from "./stats/Plot";

/** Реальні числа сесій ShopFlow за кроками: 61 307 → 42 688 → 19 717 → 11 621 → 6 411. */
const COUNTS = [61307, 42688, 19717, 11621, 6411];
const NAMES = ["Сесія (app_open)", "Перегляд товару", "Додавання до кошика", "Оформлення замовлення", "Покупка"];
const STEPS = NAMES.map((name, i) => ({ name, conv: i === 0 ? 100 : (COUNTS[i] / COUNTS[i - 1]) * 100 }));

const fmt = (n: number) => Math.round(n).toLocaleString("uk-UA");

/** Воронка з повзунками крокових конверсій: підсумкова конверсія і місце найбільшої втрати. */
export default function FunnelBuilder({ users: initialUsers = 61307 }: { users?: number }) {
  const [users, setUsers] = useState(initialUsers);
  const [conv, setConv] = useState(STEPS.map((s) => s.conv));

  const counts: number[] = [];
  conv.forEach((c, i) => counts.push(i === 0 ? users : (counts[i - 1] * c) / 100));
  const total = (counts[counts.length - 1] / users) * 100;
  const losses = counts.slice(1).map((c, i) => counts[i] - c);
  const worstAbs = losses.indexOf(Math.max(...losses)) + 1;
  const worstRel = conv.slice(1).indexOf(Math.min(...conv.slice(1))) + 1;

  // що буде, якщо покращити найслабший за часткою крок на 5 п.п.
  const improved = conv.map((c, i) => (i === worstRel ? Math.min(100, c + 5) : c));
  let acc = users;
  improved.forEach((c, i) => {
    if (i > 0) acc = (acc * c) / 100;
  });
  const gain = ((acc - counts[counts.length - 1]) / counts[counts.length - 1]) * 100;

  return (
    <VizFrame title="Побудова воронки" caption="За замовчуванням — воронка сесій ShopFlow. Рухайте крокові конверсії та дивіться на підсумкову конверсію і місце найбільшої втрати.">
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <div className="space-y-3">
          <Slider label="Сесій на вході" min={1000} max={200000} step={1000} value={users} onChange={setUsers} format={fmt} />
          {conv.slice(1).map((c, i) => (
            <Slider key={i} label={`Крок ${i + 2}: ${STEPS[i + 1].name}`} min={5} max={100} step={0.5} value={c} onChange={(v) => setConv((all) => all.map((x, j) => (j === i + 1 ? v : x)))} format={(v) => `${v.toFixed(1)}%`} />
          ))}
          <button type="button" className={btn} onClick={() => { setUsers(initialUsers); setConv(STEPS.map((s) => s.conv)); }}>
            Повернути значення ShopFlow
          </button>
        </div>
        <div>
          <ul className="space-y-1.5" aria-label="Кроки воронки">
            {counts.map((c, i) => {
              const width = Math.max(4, (c / users) * 100);
              return (
                <li key={i}>
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-semibold">{STEPS[i].name}</span>
                    <span className="font-mono tabular-nums text-muted">
                      {fmt(c)}
                      {i > 0 && ` · крок ${conv[i].toFixed(1)}% · від входу ${((c / users) * 100).toFixed(1)}%`}
                    </span>
                  </div>
                  <div className="mt-0.5 h-6 rounded bg-surface-2">
                    <div className={cn("h-6 rounded", i === worstAbs ? "bg-rose-500/70" : "bg-accent/60")} style={{ width: `${width}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-1 text-xs text-muted">Червоним виділено крок з найбільшою втратою в абсолютних числах.</p>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Наскрізна конверсія" value={`${total.toFixed(2)}%`} hint={`${fmt(counts[counts.length - 1])} покупок`} />
        <Stat label="Найбільша втрата" value={`${STEPS[worstAbs].name}`} hint={`−${fmt(losses[worstAbs - 1])} сесій`} />
        <Stat label="Найслабкіший крок за часткою" value={STEPS[worstRel].name} hint={`${conv[worstRel].toFixed(1)}% проходять`} />
        <Stat label="+5 п.п. на найслабкішому кроці" value={`+${gain.toFixed(1)}% до покупок`} hint="підсумкова конверсія зросте пропорційно" />
      </div>
      <p className="mt-3 text-sm text-muted">Підсумкова конверсія — добуток крокових: зростання будь-якого кроку на одну й ту саму частку піднімає підсумок однаково. Тому обирають крок, де реально простіше покращити, а не лише найбільш «дірявий».</p>
    </VizFrame>
  );
}

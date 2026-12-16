"use client";

import { useState } from "react";
import { normPdf, powerForN, sampleSizePerGroup, srmTest, zTestProportions } from "@/lib/stats/core";
import { cn } from "@/lib/utils";
import { VizFrame } from "./VizFrame";
import { Plot, Stat } from "./stats/Plot";

const PRESETS = [
  { id: "checkout", title: "ShopFlow: checkout_redesign", nA: 1591, xA: 180, nB: 1609, xB: 225 },
  { id: "banner", title: "ShopFlow: free_shipping_banner", nA: 1386, xA: 135, nB: 1214, xB: 125 },
  { id: "small", title: "Замало даних", nA: 200, xA: 24, nB: 200, xB: 33 },
];

const pct = (v: number, d = 2) => `${(v * 100).toLocaleString("uk-UA", { maximumFractionDigits: d })}%`;
const num = (s: string) => {
  const v = Number(s.replace(",", "."));
  return Number.isFinite(v) && v >= 0 ? v : 0;
};

function Field({ label, value, onChange, suffix }: { label: string; value: string; onChange: (v: string) => void; suffix?: string }) {
  return (
    <label className="block text-sm">
      <span className="text-muted">{label}</span>
      <span className="mt-1 flex items-center gap-1">
        <input inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} className="w-full rounded-md border border-border bg-bg px-2 py-1.5 font-mono tabular-nums" />
        {suffix && <span className="text-xs text-muted">{suffix}</span>}
      </span>
    </label>
  );
}

function Significance() {
  const [f, setF] = useState({ nA: "1591", xA: "180", nB: "1609", xB: "225", alpha: "0.05" });
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }));
  const nA = Math.round(num(f.nA));
  const nB = Math.round(num(f.nB));
  const xA = Math.min(Math.round(num(f.xA)), nA);
  const xB = Math.min(Math.round(num(f.xB)), nB);
  const alpha = Math.min(0.5, Math.max(0.001, num(f.alpha) || 0.05));
  const valid = nA > 1 && nB > 1;
  const t = valid ? zTestProportions(nA, xA, nB, xB, alpha) : null;
  const srm = valid ? srmTest([nA, nB]) : null;

  // графік: розподіл різниці за H0 і за спостережуваного ефекту, область відхилення
  const se = t ? Math.sqrt((t.pA * (1 - t.pA)) / nA + (t.pB * (1 - t.pB)) / nB) : 1;
  const range = t ? Math.max(4 * se, Math.abs(t.diff) * 1.3) : 1;
  const pts0: [number, number][] = [];
  const pts1: [number, number][] = [];
  if (t) {
    const se0 = Math.sqrt(((xA + xB) / (nA + nB)) * (1 - (xA + xB) / (nA + nB)) * (1 / nA + 1 / nB));
    for (let i = 0; i <= 200; i++) {
      const x = -range + (2 * range * i) / 200;
      pts0.push([x, normPdf(x, 0, se0)]);
      pts1.push([x, normPdf(x, t.diff, se)]);
    }
  }
  const verdict = !t ? "" : t.p < alpha ? (t.diff > 0 ? "Різниця статистично значуща: B краще за A." : "Різниця значуща: B гірше за A.") : "Різниця не значуща: даних недостатньо, щоб відрізнити ефект від випадковості.";

  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
      <div className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <button key={p.id} type="button" onClick={() => setF((s) => ({ ...s, nA: String(p.nA), xA: String(p.xA), nB: String(p.nB), xB: String(p.xB) }))} className="rounded-lg border border-border px-2.5 py-1 text-xs hover:bg-surface-2">
              {p.title}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Група A: користувачів" value={f.nA} onChange={set("nA")} />
          <Field label="A: конверсій" value={f.xA} onChange={set("xA")} />
          <Field label="Група B: користувачів" value={f.nB} onChange={set("nB")} />
          <Field label="B: конверсій" value={f.xB} onChange={set("xB")} />
        </div>
        <Field label="Рівень значущості α" value={f.alpha} onChange={set("alpha")} />
      </div>
      <div>
        {t && srm ? (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <Stat label="Конверсія A → B" value={`${pct(t.pA)} → ${pct(t.pB)}`} />
              <Stat label="Різниця" value={`${(t.diff * 100).toFixed(2)} п.п.`} hint={`відносно ${(t.lift * 100).toFixed(1)}%`} />
              <Stat label="z-статистика" value={t.z.toFixed(2)} />
              <Stat label="p-value" value={t.p < 0.0001 ? "< 0,0001" : t.p.toFixed(4).replace(".", ",")} hint={t.p < alpha ? `< α = ${alpha}` : `≥ α = ${alpha}`} />
              <Stat label={`${((1 - alpha) * 100).toFixed(0)}% ДІ різниці`} value={`[${(t.ci[0] * 100).toFixed(2)}; ${(t.ci[1] * 100).toFixed(2)}] п.п.`} />
              <Stat label="SRM (p-value)" value={srm.p < 0.0001 ? "< 0,0001" : srm.p.toFixed(4).replace(".", ",")} hint={srm.p < 0.01 ? "перекіс груп!" : "розбиття чесне"} />
            </div>
            <div className="mt-3">
              <Plot
                xDomain={[-range, range]}
                yMax={Math.max(...pts0.map((p) => p[1]), ...pts1.map((p) => p[1])) * 1.1}
                lines={[
                  { pts: pts0, stroke: "var(--muted)", dash: "5 3" },
                  { pts: pts1, stroke: "var(--accent)" },
                ]}
                vlines={[{ x: 0, stroke: "var(--muted)", label: "немає ефекту" }, { x: t.diff, stroke: "var(--accent)", label: "спостережувана" }]}
                fmtX={(v) => `${(v * 100).toFixed(1)}`}
                xLabel="різниця конверсій, п.п."
                height={190}
                label="Розподіл різниці за відсутності ефекту та за спостережуваного ефекту"
              />
              <p className="text-xs text-muted">Сірий пунктир — світ без ефекту (H₀), синя крива — оцінка реальної різниці. Чим менше вони перекриваються, тим менше p-value.</p>
            </div>
            {srm.p < 0.01 && <p className="mt-2 rounded-lg border border-rose-500/50 bg-rose-500/10 px-3 py-2 text-sm">Перекіс розмірів груп: результатам не можна довіряти, доки не знайдено причину (перевірте логіку рандомізації та логування).</p>}
            <p className={cn("mt-2 text-sm font-semibold", t.p < alpha ? "text-emerald-700 dark:text-emerald-400" : "")}>{verdict}</p>
          </>
        ) : (
          <p className="text-sm text-muted">Введіть розміри груп (більше 1 користувача).</p>
        )}
      </div>
    </div>
  );
}

function SampleSize() {
  const [f, setF] = useState({ base: "10", mde: "10", alpha: "0.05", power: "0.8", daily: "500" });
  const [rel, setRel] = useState(true);
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }));
  const p1 = Math.min(0.95, Math.max(0.001, num(f.base) / 100));
  const mdeValue = num(f.mde) / 100;
  const p2 = rel ? p1 * (1 + mdeValue) : p1 + mdeValue;
  const alpha = Math.min(0.2, Math.max(0.001, num(f.alpha) || 0.05));
  const power = Math.min(0.99, Math.max(0.5, num(f.power) || 0.8));
  const daily = Math.max(1, num(f.daily));
  const ok = p2 > 0 && p2 < 1 && Math.abs(p2 - p1) > 1e-6;
  const n = ok ? sampleSizePerGroup(p1, p2, alpha, power) : 0;
  const days = ok ? Math.ceil((2 * n) / daily) : 0;

  const pts: [number, number][] = [];
  let nMax = 1000;
  if (ok) {
    nMax = Math.max(100, Math.round(n * 2));
    for (let i = 1; i <= 120; i++) {
      const x = (nMax * i) / 120;
      pts.push([x, powerForN(x, p1, p2, alpha)]);
    }
  }

  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
      <div className="space-y-3">
        <Field label="Базова конверсія" value={f.base} onChange={set("base")} suffix="%" />
        <div className="flex gap-1.5 text-xs">
          <button type="button" onClick={() => setRel(true)} className={cn("rounded-md border px-2 py-1", rel ? "border-accent bg-accent/15 font-semibold" : "border-border")}>
            MDE відносний
          </button>
          <button type="button" onClick={() => setRel(false)} className={cn("rounded-md border px-2 py-1", !rel ? "border-accent bg-accent/15 font-semibold" : "border-border")}>
            MDE в п.п.
          </button>
        </div>
        <Field label={rel ? "Мінімально важливий приріст (MDE), %" : "Мінімально важливий приріст (MDE), п.п."} value={f.mde} onChange={set("mde")} suffix={rel ? "% від бази" : "п.п."} />
        <div className="grid grid-cols-2 gap-2">
          <Field label="Рівень значущості α" value={f.alpha} onChange={set("alpha")} />
          <Field label="Потужність 1 − β" value={f.power} onChange={set("power")} />
        </div>
        <Field label="Трафік на день (обидві групи)" value={f.daily} onChange={set("daily")} suffix="кор." />
      </div>
      <div>
        {ok ? (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <Stat label="Потрібно на групу" value={n.toLocaleString("uk-UA")} hint="користувачів" />
              <Stat label="Усього в тесті" value={(2 * n).toLocaleString("uk-UA")} />
              <Stat label="Тривалість" value={`${days} дн.`} hint={days < 7 ? "менше тижня: візьміть хоча б 7 днів" : `≈ ${(days / 7).toFixed(1)} тижн.`} />
              <Stat label="Конверсія B (ціль)" value={pct(p2)} hint={`${pct(p1)} → ${pct(p2)}`} />
            </div>
            <div className="mt-3">
              <Plot
                xDomain={[0, nMax]}
                yMax={1}
                lines={[{ pts }]}
                vlines={[{ x: n, stroke: "#e11d48", label: `n = ${n.toLocaleString("uk-UA")}` }]}
                fmtX={(v) => v.toLocaleString("uk-UA")}
                xLabel="користувачів у групі"
                height={190}
                label="Потужність тесту залежно від розміру вибірки"
              />
              <p className="text-xs text-muted">Крива — потужність: імовірність помітити ефект заданого розміру. Червона лінія — розмір, за якого вона досягає {(power * 100).toFixed(0)}%.</p>
            </div>
          </>
        ) : (
          <p className="text-sm text-muted">Конверсія цілі має залишатися між 0 і 100% і відрізнятися від базової.</p>
        )}
      </div>
    </div>
  );
}

export default function ABTestCalculator({ mode: initial = "significance" }: { mode?: "significance" | "sample" }) {
  const [mode, setMode] = useState(initial);
  return (
    <VizFrame title="Калькулятор A/B-тесту" caption="Перевірте значущість готового результату або розрахуйте, скільки користувачів потрібно зібрати до запуску тесту.">
      <div className="mb-4 flex gap-1.5" role="tablist" aria-label="Режим">
        {(
          [
            ["significance", "Значущість результату"],
            ["sample", "Розмір вибірки"],
          ] as const
        ).map(([id, title]) => (
          <button key={id} type="button" role="tab" aria-selected={mode === id} onClick={() => setMode(id)} className={cn("rounded-lg border px-3 py-1.5 text-sm", mode === id ? "border-accent bg-accent/15 font-semibold" : "border-border hover:bg-surface-2")}>
            {title}
          </button>
        ))}
      </div>
      {mode === "significance" ? <Significance /> : <SampleSize />}
    </VizFrame>
  );
}

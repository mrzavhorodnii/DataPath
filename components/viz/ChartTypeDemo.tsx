"use client";

import { useMemo, useState } from "react";
import sample from "@/data/excel/pivot-sample.json";
import { cn } from "@/lib/utils";
import { VizFrame } from "./VizFrame";

type Kind = "column" | "line" | "combo" | "waterfall" | "spark";

const KINDS: { id: Kind; label: string; use: string }[] = [
  { id: "column", label: "Стовпчаста", use: "Порівняння значень за категоріями або періодами. Вісь від нуля." },
  { id: "line", label: "Лінійна", use: "Динаміка в часі: напрям і сезонність." },
  { id: "combo", label: "Комбінована", use: "Два різні показники: стовпці (виручка) і лінія на допоміжній осі (середня позиція)." },
  { id: "waterfall", label: "Водоспад", use: "Із чого складається зміна: приріст і спад місяць до місяця." },
  { id: "spark", label: "Спарклайни", use: "Міні-графіки в клітинках: форма динаміки за кожним рядком звіту." },
];

const MONTHS = ["Січ", "Лют", "Бер", "Кві", "Тра", "Чер", "Лип", "Сер", "Вер", "Жов", "Лис", "Гру"];
const iMonth = sample.columns.indexOf("month");
const iRev = sample.columns.indexOf("revenue");
const iCat = sample.columns.indexOf("category");

const W = 640;
const H = 240;
const P = { l: 44, r: 44, t: 16, b: 28 };

const fmtK = (v: number) => `${Math.round(v / 1000).toLocaleString("uk-UA")} тис.`;

/** Типи діаграм Excel на даних ShopFlow: виручка за місяцями навчальної вибірки. */
export default function ChartTypeDemo() {
  const [kind, setKind] = useState<Kind>("column");
  const [zero, setZero] = useState(true);

  const data = useMemo(() => {
    const rev = new Array(12).fill(0);
    const cnt = new Array(12).fill(0);
    const byCat = new Map<string, number[]>();
    for (const r of sample.rows) {
      const m = Number(String(r[iMonth]).slice(5, 7)) - 1;
      const v = Number(r[iRev]);
      rev[m] += v;
      cnt[m] += 1;
      const c = String(r[iCat]);
      if (!byCat.has(c)) byCat.set(c, new Array(12).fill(0));
      byCat.get(c)![m] += v;
    }
    const avg = rev.map((v, i) => (cnt[i] ? v / cnt[i] : 0));
    const cats = [...byCat.entries()].sort((a, b) => b[1].reduce((x, y) => x + y, 0) - a[1].reduce((x, y) => x + y, 0)).slice(0, 5);
    return { rev, avg, cats };
  }, []);

  const iw = W - P.l - P.r;
  const ih = H - P.t - P.b;
  const bw = iw / 12;
  const x = (i: number) => P.l + bw * i + bw / 2;

  const axisLo = zero ? 0 : Math.min(...data.rev) * 0.9;
  const hi = Math.max(...data.rev) * 1.08;
  const y = (v: number) => P.t + ih - ((v - axisLo) / (hi - axisLo)) * ih;
  const avgHi = Math.max(...data.avg) * 1.15;
  const yAvg = (v: number) => P.t + ih - (v / avgHi) * ih;

  // водоспад: старт — січень, кроки — зміни, підсумок — грудень
  const steps = data.rev.slice(1).map((v, i) => v - data.rev[i]);
  let run = data.rev[0];
  const fall = steps.map((d) => {
    const from = run;
    run += d;
    return { from, to: run, d };
  });
  const wHi = Math.max(...fall.flatMap((f) => [f.from, f.to]), data.rev[0]) * 1.08;
  const yW = (v: number) => P.t + ih - (v / wHi) * ih;
  const bw13 = iw / 13;

  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <VizFrame title="Типи діаграм на даних ShopFlow" caption="Виручка за місяцями 2025 року (навчальна вибірка). Перемикайте тип діаграми; у стовпчастій спробуйте обрізати вісь.">
      <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Тип діаграми">
        {KINDS.map((k) => (
          <button key={k.id} type="button" aria-pressed={kind === k.id} onClick={() => setKind(k.id)} className={cn("rounded-lg border px-2.5 py-1 text-xs", kind === k.id ? "border-accent bg-accent/15 font-semibold" : "border-border hover:bg-surface-2")}>
            {k.label}
          </button>
        ))}
      </div>
      <p className="mb-2 text-sm">{KINDS.find((k) => k.id === kind)?.use}</p>

      {kind !== "spark" && (
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Діаграма: ${KINDS.find((k) => k.id === kind)?.label}`}>
          {ticks.map((t) => {
            const v = kind === "waterfall" ? wHi * t : axisLo + (hi - axisLo) * t;
            const yy = kind === "waterfall" ? yW(v) : y(v);
            return (
              <g key={t}>
                <line x1={P.l} x2={W - P.r} y1={yy} y2={yy} stroke="var(--border)" />
                <text x={P.l - 6} y={yy + 4} textAnchor="end" fontSize="10" fill="var(--muted)">
                  {fmtK(v)}
                </text>
              </g>
            );
          })}
          {kind === "combo" &&
            ticks.map((t) => (
              <text key={t} x={W - P.r + 6} y={yAvg(avgHi * t) + 4} fontSize="10" fill="var(--muted)">
                {Math.round(avgHi * t).toLocaleString("uk-UA")}
              </text>
            ))}
          {(kind === "column" || kind === "combo") &&
            data.rev.map((v, i) => <rect key={i} x={x(i) - bw * 0.32} y={y(v)} width={bw * 0.64} height={Math.max(0, P.t + ih - y(v))} fill="var(--accent)" opacity={0.6} />)}
          {kind === "line" && (
            <polyline fill="none" stroke="var(--accent)" strokeWidth={2.5} points={data.rev.map((v, i) => `${x(i)},${y(v)}`).join(" ")} />
          )}
          {kind === "line" && data.rev.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={3} fill="var(--accent)" />)}
          {kind === "combo" && (
            <>
              <polyline fill="none" stroke="#e11d48" strokeWidth={2.5} points={data.avg.map((v, i) => `${x(i)},${yAvg(v)}`).join(" ")} />
              {data.avg.map((v, i) => (
                <circle key={i} cx={x(i)} cy={yAvg(v)} r={3} fill="#e11d48" />
              ))}
            </>
          )}
          {kind === "waterfall" && (
            <>
              <rect x={P.l + bw13 * 0.15} y={yW(data.rev[0])} width={bw13 * 0.7} height={P.t + ih - yW(data.rev[0])} fill="var(--muted)" opacity={0.6} />
              {fall.map((f, i) => (
                <rect key={i} x={P.l + bw13 * (i + 1) + bw13 * 0.15} y={yW(Math.max(f.from, f.to))} width={bw13 * 0.7} height={Math.max(1, Math.abs(yW(f.to) - yW(f.from)))} fill={f.d >= 0 ? "#16a34a" : "#e11d48"} opacity={0.7} />
              ))}
              <rect x={P.l + bw13 * 12 + bw13 * 0.15} y={yW(data.rev[11])} width={bw13 * 0.7} height={P.t + ih - yW(data.rev[11])} fill="var(--muted)" opacity={0.6} />
            </>
          )}
          {kind === "waterfall"
            ? ["Січ", ...MONTHS.slice(1), "Гру"].map((m, i) => (
                <text key={i} x={P.l + bw13 * i + bw13 / 2} y={H - 8} textAnchor="middle" fontSize="10" fill="var(--muted)">
                  {i === 12 ? "Підсумок" : m}
                </text>
              ))
            : MONTHS.map((m, i) => (
                <text key={m} x={x(i)} y={H - 8} textAnchor="middle" fontSize="10" fill="var(--muted)">
                  {m}
                </text>
              ))}
        </svg>
      )}

      {kind === "spark" && (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full border-collapse text-sm">
            <thead className="bg-surface-2 text-left">
              <tr>
                <th className="px-3 py-1.5">Категорія</th>
                <th className="px-3 py-1.5 text-right">Виручка, тис.</th>
                <th className="px-3 py-1.5">Динаміка за місяцями</th>
              </tr>
            </thead>
            <tbody>
              {data.cats.map(([name, vals]) => {
                const lo = Math.min(...vals);
                const mx = Math.max(...vals);
                const pts = vals.map((v, i) => `${(i / 11) * 110 + 2},${22 - ((v - lo) / (mx - lo || 1)) * 18}`);
                const maxI = vals.indexOf(mx);
                return (
                  <tr key={name} className="border-t border-border">
                    <td className="px-3 py-1">{name}</td>
                    <td className="px-3 py-1 text-right tabular-nums">{Math.round(vals.reduce((a, b) => a + b, 0) / 1000).toLocaleString("uk-UA")}</td>
                    <td className="px-3 py-1">
                      <svg viewBox="0 0 114 26" className="h-6 w-28" role="img" aria-label={`Динаміка ${name}`}>
                        <polyline fill="none" stroke="var(--accent)" strokeWidth={1.5} points={pts.join(" ")} />
                        <circle cx={(maxI / 11) * 110 + 2} cy={22 - 18} r={2.5} fill="#e11d48" />
                      </svg>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {kind === "column" && (
        <label className="mt-3 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={zero} onChange={(e) => setZero(e.target.checked)} />
          Вісь значень починається з нуля
        </label>
      )}
      {kind === "column" && !zero && <p className="mt-1 text-xs text-muted">Обрізана вісь роздмухує відмінності: грудень виглядає вищим за січень у десятки разів, хоча насправді — приблизно в чотири. Для стовпців вісь має починатися з нуля.</p>}
      {kind === "combo" && <p className="mt-2 text-xs text-muted">Червона лінія — середня виручка позиції замовлення (права вісь). Стовпці й лінія вимірюються в різних одиницях, тому потрібна допоміжна вісь.</p>}
      {kind === "waterfall" && <p className="mt-2 text-xs text-muted">Зелені стовпчики — приріст до попереднього місяця, червоні — спад. Сірі крайні — початкове (січень) і кінцеве (грудень) значення.</p>}
      {kind === "spark" && <p className="mt-2 text-xs text-muted">Червона точка — максимальний місяць. Спарклайни показують форму динаміки, а не точні значення: їх розміщують поруч із числами.</p>}
    </VizFrame>
  );
}

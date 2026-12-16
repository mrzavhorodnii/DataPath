"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Download, Expand, Hand, KeyRound, Link2, Minus, Plus, Scan, X } from "lucide-react";
import type { SchemaRelation, SchemaTable } from "@/lib/datasets";
import { cn } from "@/lib/utils";
import { withBase } from "@/lib/base-path";

const W = 250; // ширина картки таблиці
const HEAD = 38;
const ROW = 22;
const PAD = 8;
const MARGIN = 50;

/** Розташування таблиць на полотні підібрано вручну: зв’язки майже не перетинаються. */
const POSITIONS: Record<string, { x: number; y: number }> = {
  order_items: { x: 320, y: 0 },
  orders: { x: 640, y: 0 },
  users: { x: 960, y: 0 },
  subscriptions: { x: 1280, y: 0 },
  products: { x: 0, y: 290 },
  events: { x: 960, y: 310 },
  ab_test_results: { x: 1280, y: 310 },
  employees: { x: 0, y: 620 },
  marketing_spend: { x: 640, y: 560 },
};

interface Placed extends SchemaTable {
  x: number;
  y: number;
  h: number;
}

const heightOf = (t: SchemaTable) => HEAD + t.columns.length * ROW + PAD;
const rowY = (t: Placed, column: string) => t.y + HEAD + Math.max(0, t.columns.findIndex((c) => c.name === column)) * ROW + ROW / 2;

interface View {
  x: number;
  y: number;
  k: number;
}

const MIN_K = 0.25;
const MAX_K = 2.5;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

function edgeGeometry(rel: SchemaRelation, map: Map<string, Placed>) {
  const child = map.get(rel.from.table)!;
  const parent = map.get(rel.to.table)!;
  if (child === parent) {
    const y1 = rowY(child, rel.from.column);
    const y2 = rowY(parent, rel.to.column);
    const x = child.x + W;
    return { d: `M${x},${y1} C${x + 70},${y1} ${x + 70},${y2} ${x},${y2}`, label: { x: x + 62, y: (y1 + y2) / 2 }, childEnd: { x: x + 8, y: y1 }, parentEnd: { x: x + 8, y: y2 } };
  }
  const sameColumn = Math.abs(child.x - parent.x) < W / 2;
  if (sameColumn) {
    const down = child.y > parent.y;
    const x1 = child.x + W / 2;
    const y1 = down ? child.y : child.y + child.h;
    const x2 = parent.x + W / 2;
    const y2 = down ? parent.y + parent.h : parent.y;
    const m = (y1 + y2) / 2;
    return { d: `M${x1},${y1} C${x1},${m} ${x2},${m} ${x2},${y2}`, label: { x: (x1 + x2) / 2 + 8, y: m }, childEnd: { x: x1 + 10, y: y1 + (down ? -8 : 14) }, parentEnd: { x: x2 + 10, y: y2 + (down ? 14 : -8) } };
  }
  const toRight = child.x > parent.x;
  const x1 = toRight ? child.x : child.x + W;
  const x2 = toRight ? parent.x + W : parent.x;
  const y1 = rowY(child, rel.from.column);
  const y2 = rowY(parent, rel.to.column);
  const m = (x1 + x2) / 2;
  return {
    d: `M${x1},${y1} C${m},${y1} ${m},${y2} ${x2},${y2}`,
    label: { x: m, y: (y1 + y2) / 2 - 6 },
    childEnd: { x: x1 + (toRight ? -12 : 12), y: y1 - 6 },
    parentEnd: { x: x2 + (toRight ? 12 : -12), y: y2 - 6 },
  };
}

export default function InteractiveSchema({ tables, relations }: { tables: SchemaTable[]; relations: SchemaRelation[] }) {
  const placed = useMemo<Placed[]>(() => tables.map((t) => ({ ...t, ...(POSITIONS[t.name] ?? { x: 0, y: 0 }), h: heightOf(t) })), [tables]);
  const byName = useMemo(() => new Map(placed.map((t) => [t.name, t])), [placed]);
  const canvas = useMemo(() => ({ w: Math.max(...placed.map((t) => t.x + W)) + MARGIN * 2, h: Math.max(...placed.map((t) => t.y + t.h)) + MARGIN * 2 }), [placed]);

  const boxRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 0.6 });
  const [animate, setAnimate] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ view: View; dist: number; cx: number; cy: number; moved: number } | null>(null);

  const fitView = useCallback((): View => {
    const el = boxRef.current;
    const cw = el?.clientWidth ?? 900;
    const ch = el?.clientHeight ?? 600;
    const k = clamp(Math.min(cw / canvas.w, ch / canvas.h), MIN_K, 1);
    return { k, x: (cw - canvas.w * k) / 2, y: (ch - canvas.h * k) / 2 };
  }, [canvas]);

  const go = useCallback((v: View, smooth = true) => {
    setAnimate(smooth);
    setView(v);
  }, []);

  useLayoutEffect(() => {
    go(fitView(), false);
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      if (!gesture.current) go(fitView(), false);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [fitView, go]);

  const zoomBy = (factor: number, cx?: number, cy?: number) => {
    const el = boxRef.current;
    if (!el) return;
    const px = cx ?? el.clientWidth / 2;
    const py = cy ?? el.clientHeight / 2;
    setAnimate(false);
    setView((v) => {
      const k = clamp(v.k * factor, MIN_K, MAX_K);
      const r = k / v.k;
      return { k, x: px - (px - v.x) * r, y: py - (py - v.y) * r };
    });
  };

  const focusTable = (name: string) => {
    const el = boxRef.current;
    const t = byName.get(name);
    if (!el || !t) return;
    const cw = el.clientWidth;
    const ch = el.clientHeight;
    const k = clamp(Math.min((cw - 80) / (W + 40), (ch - 80) / (t.h + 40), 1.4), MIN_K, MAX_K);
    go({ k, x: cw / 2 - (t.x + W / 2) * k, y: ch / 2 - (t.y + t.h / 2) * k });
  };

  const select = (name: string | null, focus = false) => {
    setSelected(name);
    if (name && focus) focusTable(name);
  };

  // Ctrl/⌘ + колесо (і щипок на трекпаді) — масштаб; звичайне колесо гортає сторінку.
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      zoomBy(Math.exp(-e.deltaY * 0.01), e.clientX - rect.left, e.clientY - rect.top);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  });

  const onPointerDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    const dist = pts.length === 2 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0;
    gesture.current = { view, dist, cx: e.clientX, cy: e.clientY, moved: 0 };
    setAnimate(false);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return;
    const prev = pointers.current.get(e.pointerId)!;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    if (pts.length === 2) {
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const rect = boxRef.current!.getBoundingClientRect();
      const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
      const midY = (pts[0].y + pts[1].y) / 2 - rect.top;
      if (gesture.current.dist) zoomBy(dist / gesture.current.dist, midX, midY);
      gesture.current.dist = dist;
      gesture.current.moved += 10;
      return;
    }
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    gesture.current.moved += Math.abs(dx) + Math.abs(dy);
    if (gesture.current.moved > 4) setDragging(true);
    setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
  };
  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (!pointers.current.size) {
      const moved = gesture.current?.moved ?? 0;
      gesture.current = null;
      setDragging(false);
      // Клік по порожньому місцю без перетягування знімає виділення.
      if (moved <= 4 && (e.target as HTMLElement).closest("[data-table]") === null) setSelected(null);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = 60;
    if (e.key === "+" || e.key === "=") zoomBy(1.2);
    else if (e.key === "-") zoomBy(1 / 1.2);
    else if (e.key === "0") go(fitView());
    else if (e.key === "ArrowLeft") setView((v) => ({ ...v, x: v.x + step }));
    else if (e.key === "ArrowRight") setView((v) => ({ ...v, x: v.x - step }));
    else if (e.key === "ArrowUp") setView((v) => ({ ...v, y: v.y + step }));
    else if (e.key === "ArrowDown") setView((v) => ({ ...v, y: v.y - step }));
    else if (e.key === "Escape") setSelected(null);
    else return;
    e.preventDefault();
  };

  const related = useMemo(() => {
    if (!selected) return null;
    const set = new Set([selected]);
    for (const r of relations) {
      if (r.from.table === selected) set.add(r.to.table);
      if (r.to.table === selected) set.add(r.from.table);
    }
    return set;
  }, [selected, relations]);

  const current = selected ? byName.get(selected) ?? null : null;
  const links = current
    ? relations.filter((r) => r.from.table === current.name || r.to.table === current.name)
    : [];

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="min-w-0">
        <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Таблиці схеми">
          {placed.map((t) => (
            <button
              key={t.name}
              type="button"
              aria-pressed={selected === t.name}
              onClick={() => select(selected === t.name ? null : t.name, true)}
              className={cn(
                "rounded-md border px-2.5 py-1 font-mono text-xs transition-colors",
                selected === t.name ? "border-brand bg-brand/15 font-semibold" : "border-border bg-surface hover:bg-surface-2",
              )}
            >
              {t.name}
            </button>
          ))}
        </div>

        <div
          ref={boxRef}
          role="application"
          aria-label="Інтерактивна схема бази даних ShopFlow. Перетягуйте для переміщення, Ctrl і колесо миші або кнопки плюс і мінус для масштабу, стрілки для зсуву."
          tabIndex={0}
          onKeyDown={onKeyDown}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className={cn(
            "relative h-[34rem] touch-none select-none overflow-hidden rounded-xl border border-border bg-surface outline-none focus-visible:ring-2 focus-visible:ring-brand sm:h-[40rem]",
            dragging ? "cursor-grabbing" : "cursor-grab",
          )}
          style={{ backgroundImage: "radial-gradient(var(--border) 1px, transparent 1px)", backgroundSize: `${24 * view.k}px ${24 * view.k}px`, backgroundPosition: `${view.x}px ${view.y}px` }}
        >
          <div
            className="absolute left-0 top-0 origin-top-left"
            style={{
              width: canvas.w,
              height: canvas.h,
              transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})`,
              transition: animate ? "transform 320ms cubic-bezier(.2,.8,.2,1)" : "none",
            }}
          >
            <svg width={canvas.w} height={canvas.h} className="pointer-events-none absolute left-0 top-0 overflow-visible" aria-hidden="true">
              <g transform={`translate(${MARGIN},${MARGIN})`}>
                {relations.map((r, i) => {
                  const g = edgeGeometry(r, byName);
                  const on = !selected || r.from.table === selected || r.to.table === selected;
                  const hot = Boolean(selected) && on;
                  const color = hot ? "var(--brand)" : "var(--border-strong)";
                  return (
                    <g key={i} opacity={on ? 1 : 0.15}>
                      <path d={g.d} fill="none" stroke={color} strokeWidth={hot ? 2.5 : 1.5} strokeDasharray={r.kind === "soft" ? "6 5" : undefined} />
                      <text x={g.parentEnd.x} y={g.parentEnd.y} fontSize="12" fontWeight="700" fill={color} textAnchor="middle">
                        1
                      </text>
                      {r.kind === "fk" && (
                        <text x={g.childEnd.x} y={g.childEnd.y} fontSize="12" fontWeight="700" fill={color} textAnchor="middle">
                          N
                        </text>
                      )}
                      <text x={g.label.x} y={g.label.y} fontSize="11" fill="var(--muted)" textAnchor="middle" stroke="var(--surface)" strokeWidth="4" paintOrder="stroke">
                        {r.label}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>

            {placed.map((t) => {
              const dim = related ? !related.has(t.name) : false;
              const isSel = selected === t.name;
              return (
                <div
                  key={t.name}
                  data-table={t.name}
                  onClick={() => select(isSel ? null : t.name)}
                  onDoubleClick={() => {
                    setSelected(t.name);
                    focusTable(t.name);
                  }}
                  className={cn(
                    "absolute cursor-pointer overflow-hidden rounded-xl border bg-bg text-left shadow-sm transition-[opacity,box-shadow,border-color]",
                    isSel ? "border-brand shadow-lg ring-2 ring-brand/40" : "border-border-strong hover:border-brand",
                    dim && "opacity-25",
                  )}
                  style={{ left: t.x + MARGIN, top: t.y + MARGIN, width: W, height: t.h }}
                >
                  <div className="flex items-center justify-between gap-2 border-b border-border bg-surface-2 px-3" style={{ height: HEAD }}>
                    <span className="font-mono text-[0.8125rem] font-bold">{t.name}</span>
                    <span className="text-[0.6875rem] tabular-nums text-muted">{t.rows.toLocaleString("uk-UA")} рядк.</span>
                  </div>
                  <ul>
                    {t.columns.map((c) => (
                      <li key={c.name} className="flex items-center gap-2 px-3 font-mono text-[0.75rem]" style={{ height: ROW }}>
                        <span className="w-6 shrink-0 text-[0.625rem] font-bold">
                          {c.pk && <span className="text-brand">PK</span>}
                          {c.pk && c.fk && <span className="text-muted">/</span>}
                          {c.fk && <span className="text-accent">FK</span>}
                        </span>
                        <span className={cn("min-w-0 flex-1 truncate", c.pk && "font-semibold")}>{c.name}</span>
                        <span className="shrink-0 text-[0.6875rem] text-muted">{c.type.replace(/\(.*\)/, "")}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>

          <div className="absolute right-3 top-3 flex flex-col gap-1.5" onPointerDown={(e) => e.stopPropagation()}>
            {[
              { label: "Наблизити", icon: <Plus className="size-4" aria-hidden="true" />, run: () => zoomBy(1.25) },
              { label: "Віддалити", icon: <Minus className="size-4" aria-hidden="true" />, run: () => zoomBy(1 / 1.25) },
              { label: "Показати всю схему", icon: <Scan className="size-4" aria-hidden="true" />, run: () => go(fitView()) },
            ].map((b) => (
              <button
                key={b.label}
                type="button"
                onClick={b.run}
                aria-label={b.label}
                title={b.label}
                className="flex size-9 items-center justify-center rounded-lg border border-border bg-bg shadow-sm hover:bg-surface-2"
              >
                {b.icon}
              </button>
            ))}
          </div>
          <p className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-1.5 rounded-md bg-bg/90 px-2 py-1 text-[0.6875rem] text-muted shadow-sm">
            <Hand className="size-3.5" aria-hidden="true" />
            Перетягуйте · Ctrl + колесо — масштаб · подвійний клік по таблиці — наблизити · масштаб {Math.round(view.k * 100)}%
          </p>
        </div>

        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
          <span>
            <span className="font-bold text-brand">PK</span> — первинний ключ
          </span>
          <span>
            <span className="font-bold text-accent">FK</span> — зовнішній ключ
          </span>
          <span>
            <span className="font-bold">1</span> — батьківська таблиця, <span className="font-bold">N</span> — «багато» (дочірня таблиця)
          </span>
          <span>Пунктир — зв’язок за значенням текстового поля без обмеження</span>
        </p>
      </div>

      <div aria-live="polite" className="min-w-0 rounded-xl border border-border bg-surface p-4 xl:max-h-[44rem] xl:overflow-y-auto">
        {current ? (
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-mono text-lg font-bold">{current.name}</h3>
                <p className="text-sm text-muted">{current.title}</p>
              </div>
              <button type="button" onClick={() => setSelected(null)} aria-label="Зняти виділення" className="rounded-md p-1 text-muted hover:bg-surface-2 hover:text-fg">
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-2 text-sm text-muted">{current.description}</p>
            <p className="mt-2 text-sm">
              <span className="text-muted">Один рядок — </span>
              {current.grain}. <span className="text-muted">Рядків: </span>
              <span className="tabular-nums">{current.rows.toLocaleString("uk-UA")}</span>
            </p>

            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => focusTable(current.name)} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-sm font-medium hover:bg-surface-2">
                <Expand className="size-4" aria-hidden="true" />
                Наблизити
              </button>
              <a href={withBase(`/datasets/shopflow/${current.name}.csv`)} download className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-sm font-medium hover:bg-surface-2">
                <Download className="size-4" aria-hidden="true" />
                CSV
              </a>
            </div>

            {links.length > 0 && (
              <div className="mt-4">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">Зв’язки</h4>
                <ul className="mt-2 space-y-1.5 text-sm">
                  {links.map((r, i) => {
                    const outgoing = r.from.table === current.name;
                    const other = outgoing ? r.to.table : r.from.table;
                    return (
                      <li key={i} className="flex flex-wrap items-center gap-x-1.5">
                        <Link2 className="size-3.5 text-muted" aria-hidden="true" />
                        <code className="font-mono text-xs">
                          {r.from.table}.{r.from.column}
                        </code>
                        <span className="text-muted">→</span>
                        <button type="button" onClick={() => select(other, true)} className="font-mono text-xs font-semibold text-accent hover:underline">
                          {r.to.table}.{r.to.column}
                        </button>
                        {r.kind === "soft" && <span className="text-xs text-muted">(за текстом)</span>}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <div className="mt-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">Стовпці</h4>
              <dl className="mt-2 divide-y divide-border">
                {current.columns.map((c) => (
                  <div key={c.name} className="py-2">
                    <dt className="flex items-center gap-1.5 font-mono text-[0.8125rem] font-semibold">
                      {c.pk && <KeyRound className="size-3.5 text-brand" aria-label="Первинний ключ" />}
                      {c.name}
                      <span className="ml-auto font-normal text-muted">{c.type}</span>
                    </dt>
                    <dd className="mt-0.5 text-xs text-muted">{c.description}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        ) : (
          <div className="text-sm">
            <h3 className="font-semibold">Як користуватися схемою</h3>
            <ul className="mt-3 space-y-2 text-muted">
              <li>Натисніть на таблицю — підсвітяться її зв’язки, а тут з’явиться опис усіх стовпців.</li>
              <li>Подвійний клік (або кнопка «Наблизити») збільшує вибрану таблицю.</li>
              <li>Схему можна перетягувати; масштаб — кнопки «+» і «−» або Ctrl і колесо миші, на тачскрині — щипок.</li>
              <li>З клавіатури: фокус на схемі, далі «+», «−», «0» (уся схема) і стрілки.</li>
            </ul>
            <p className="mt-4 text-muted">
              Таблиць: <span className="font-semibold text-fg">{tables.length}</span>, зв’язків: <span className="font-semibold text-fg">{relations.length}</span>.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

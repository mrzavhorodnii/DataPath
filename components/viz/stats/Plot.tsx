import type { ReactNode } from "react";

export interface Bar {
  x0: number;
  x1: number;
  h: number;
  fill?: string;
}

export interface Line {
  pts: [number, number][];
  stroke?: string;
  dash?: string;
  width?: number;
}

export interface VLine {
  x: number;
  label?: string;
  stroke?: string;
  dash?: string;
}

interface Props {
  xDomain: [number, number];
  yMax: number;
  bars?: Bar[];
  lines?: Line[];
  vlines?: VLine[];
  xLabel?: string;
  height?: number;
  /** Підписи по осі X форматуються цією функцією. */
  fmtX?: (v: number) => string;
  children?: ReactNode;
  label: string;
}

const W = 640;
const PAD = { l: 8, r: 8, t: 14, b: 26 };

export function niceTicks(lo: number, hi: number, count = 6): number[] {
  const span = hi - lo;
  if (span <= 0) return [lo];
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / mag;
  const step = (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * mag;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-9; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : v);
  return out;
}

/** Легкий SVG-графік: стовпчики гістограми, криві та вертикальні лінії. Кольори беруться з токенів теми. */
export function Plot({ xDomain, yMax, bars = [], lines = [], vlines = [], xLabel, height = 220, fmtX, children, label }: Props) {
  const [x0, x1] = xDomain;
  const sx = (x: number) => PAD.l + ((x - x0) / (x1 - x0 || 1)) * (W - PAD.l - PAD.r);
  const sy = (y: number) => height - PAD.b - (Math.min(y, yMax) / (yMax || 1)) * (height - PAD.b - PAD.t);
  const ticks = niceTicks(x0, x1);
  const f = fmtX ?? ((v: number) => String(+v.toPrecision(6)));
  return (
    <svg viewBox={`0 0 ${W} ${height}`} className="h-auto w-full" role="img" aria-label={label}>
      <line x1={PAD.l} x2={W - PAD.r} y1={height - PAD.b} y2={height - PAD.b} stroke="var(--border-strong)" />
      {ticks.map((t) => (
        <g key={t}>
          <line x1={sx(t)} x2={sx(t)} y1={height - PAD.b} y2={height - PAD.b + 4} stroke="var(--border-strong)" />
          <text x={sx(t)} y={height - PAD.b + 16} textAnchor="middle" fontSize="11" fill="var(--muted)">
            {f(t)}
          </text>
        </g>
      ))}
      {bars.map((b, i) => (
        <rect
          key={i}
          x={sx(b.x0)}
          y={sy(b.h)}
          width={Math.max(0.5, sx(b.x1) - sx(b.x0) - 0.6)}
          height={Math.max(0, height - PAD.b - sy(b.h))}
          fill={b.fill ?? "var(--accent)"}
          opacity={0.55}
        />
      ))}
      {lines.map((l, i) => (
        <polyline
          key={i}
          points={l.pts.map(([x, y]) => `${sx(x).toFixed(1)},${sy(y).toFixed(1)}`).join(" ")}
          fill="none"
          stroke={l.stroke ?? "var(--fg)"}
          strokeWidth={l.width ?? 2}
          strokeDasharray={l.dash}
          strokeLinejoin="round"
        />
      ))}
      {vlines.map((v, i) => (
        <g key={i}>
          <line x1={sx(v.x)} x2={sx(v.x)} y1={PAD.t - 4} y2={height - PAD.b} stroke={v.stroke ?? "var(--fg)"} strokeWidth={1.5} strokeDasharray={v.dash ?? "4 3"} />
          {v.label && (
            <text x={sx(v.x) + 4} y={PAD.t + 6 + (i % 3) * 13} fontSize="11" fill={v.stroke ?? "var(--fg)"}>
              {v.label}
            </text>
          )}
        </g>
      ))}
      {xLabel && (
        <text x={W - PAD.r} y={height - 2} textAnchor="end" fontSize="11" fill="var(--muted)">
          {xLabel}
        </text>
      )}
      {children}
    </svg>
  );
}

/** Гістограма з масиву значень: повертає стовпчики зі щільністю (площа = 1). */
export function histogram(values: number[], lo: number, hi: number, bins: number): Bar[] {
  const w = (hi - lo) / bins;
  const counts = new Array<number>(bins).fill(0);
  for (const v of values) {
    const i = Math.floor((v - lo) / w);
    if (i >= 0 && i < bins) counts[i]++;
  }
  const n = values.length || 1;
  return counts.map((c, i) => ({ x0: lo + i * w, x1: lo + (i + 1) * w, h: c / n / w }));
}

export function Slider({ label, value, min, max, step, onChange, format }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; format?: (v: number) => string }) {
  const id = `sl-${label.replace(/\W+/g, "")}`;
  return (
    <label htmlFor={id} className="block text-sm">
      <span className="flex justify-between gap-2">
        <span className="text-muted">{label}</span>
        <span className="font-mono font-semibold tabular-nums">{format ? format(value) : value}</span>
      </span>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-1 w-full accent-[var(--accent)]" />
    </label>
  );
}

export function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg border border-border bg-surface-2 px-3 py-2">
      <p className="text-xs text-muted">{label}</p>
      <p className="font-mono text-base font-semibold tabular-nums">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/components/ui/cn";

/** Bredden på beholderen, så diagrammene tegnes i ekte piksler. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** Pene aksetall: 0, 2 500, 5 000 … */
function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

type Tip = { x: number; y: number; lines: string[] } | null;

function Tooltip({ tip }: { tip: Tip }) {
  if (!tip) return null;
  return (
    <div
      className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-xl border border-line bg-card px-3 py-2 text-[12px] whitespace-nowrap text-ink shadow-lg"
      style={{ left: tip.x, top: tip.y - 8 }}
    >
      {tip.lines.map((l, i) => (
        <div key={i} className={i === 0 ? "font-semibold" : "text-muted tabular"}>{l}</div>
      ))}
    </div>
  );
}

function Grid({ width, left, top, plotH, max, format }: { width: number; left: number; top: number; plotH: number; max: number; format: (v: number) => string }) {
  return (
    <>
      {[0, 0.5, 1].map((f) => {
        const y = top + plotH - f * plotH;
        return (
          <g key={f}>
            <line x1={left} x2={width} y1={y} y2={y} stroke="var(--chart-grid)" />
            <text x={left - 8} y={y + 4} textAnchor="end" fill="var(--muted)" fontSize={11} className="tabular">{format(f * max)}</text>
          </g>
        );
      })}
    </>
  );
}

/** Stolpediagram med én serie. Hover/fokus viser verdien. Tynne stolper, avrundet topp, svakt rutenett. */
export function BarChart({
  data,
  format,
  axisFormat,
  height = 220,
  label,
  labelEvery = 1,
}: {
  data: { label: string; value: number; detail?: string }[];
  format: (v: number) => string;
  axisFormat?: (v: number) => string;
  height?: number;
  label: string;
  labelEvery?: number;
}) {
  const [ref, width] = useWidth();
  const [tip, setTip] = useState<Tip>(null);
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
  const left = 56, top = 10, bottom = 24;
  const plotH = height - top - bottom;
  const slot = width > left ? (width - left) / data.length : 0;
  const bw = Math.max(2, Math.min(36, slot * 0.62));

  return (
    <div ref={ref} className="relative" onMouseLeave={() => setTip(null)}>
      {width > 0 && (
        <svg role="img" aria-label={label} width={width} height={height}>
          <Grid width={width} left={left} top={top} plotH={plotH} max={max} format={axisFormat ?? format} />
          {data.map((d, i) => {
            const cx = left + slot * (i + 0.5);
            const h = (d.value / max) * plotH;
            const y = top + plotH - h;
            const show = () => setTip({ x: cx, y, lines: [d.label, format(d.value), ...(d.detail ? [d.detail] : [])] });
            return (
              <g key={i}>
                <rect x={left + slot * i} y={top} width={slot} height={plotH} fill="transparent" tabIndex={0} aria-label={`${d.label}: ${format(d.value)}`} onMouseEnter={show} onFocus={show} onBlur={() => setTip(null)} className="outline-none" />
                {h > 0 && <path d={roundedTop(cx - bw / 2, y, bw, h, Math.min(4, bw / 2))} fill="var(--chart-1)" pointerEvents="none" />}
                {i % labelEvery === 0 && (
                  <text x={cx} y={height - 6} textAnchor="middle" fill="var(--muted)" fontSize={11}>{d.label}</text>
                )}
              </g>
            );
          })}
        </svg>
      )}
      <Tooltip tip={tip} />
    </div>
  );
}

/** Rektangel med avrundet topp og rett bunn (forankret i grunnlinjen). */
function roundedTop(x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, h);
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`;
}

/** To serier side om side (bestilt vs. ønsket tid). Serie 2 er skravert i tillegg til farge. */
export function GroupedBarChart({
  data,
  series,
  height = 220,
  label,
}: {
  data: { label: string; a: number; b: number }[];
  series: [string, string];
  height?: number;
  label: string;
}) {
  const [ref, width] = useWidth();
  const [tip, setTip] = useState<Tip>(null);
  const max = niceMax(Math.max(0, ...data.flatMap((d) => [d.a, d.b])));
  const left = 36, top = 10, bottom = 24;
  const plotH = height - top - bottom;
  const slot = width > left ? (width - left) / data.length : 0;
  const bw = Math.max(2, Math.min(18, slot * 0.34));

  return (
    <div>
      <div className="mb-3 flex gap-4 text-[12px] text-muted">
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-chart-1" />{series[0]}</span>
        <span className="flex items-center gap-1.5">
          <svg width="10" height="10" aria-hidden><rect width="10" height="10" rx="2" fill="url(#hatch)" /></svg>
          {series[1]}
        </span>
      </div>
      <div ref={ref} className="relative" onMouseLeave={() => setTip(null)}>
        <svg width="0" height="0" className="absolute">
          <defs>
            <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="6" height="6" fill="var(--chart-2)" />
              <line x1="0" y1="0" x2="0" y2="6" stroke="var(--card)" strokeWidth="1.5" />
            </pattern>
          </defs>
        </svg>
        {width > 0 && (
          <svg role="img" aria-label={label} width={width} height={height}>
            <Grid width={width} left={left} top={top} plotH={plotH} max={max} format={(v) => String(Math.round(v))} />
            {data.map((d, i) => {
              const cx = left + slot * (i + 0.5);
              const ha = (d.a / max) * plotH;
              const hb = (d.b / max) * plotH;
              const show = () => setTip({ x: cx, y: top + plotH - Math.max(ha, hb), lines: [d.label, `${series[0]}: ${d.a}`, `${series[1]}: ${d.b}`] });
              return (
                <g key={i}>
                  <rect x={left + slot * i} y={top} width={slot} height={plotH} fill="transparent" tabIndex={0} aria-label={`${d.label}: ${series[0]} ${d.a}, ${series[1]} ${d.b}`} onMouseEnter={show} onFocus={show} onBlur={() => setTip(null)} className="outline-none" />
                  {ha > 0 && <path d={roundedTop(cx - bw - 1, top + plotH - ha, bw, ha, 3)} fill="var(--chart-1)" pointerEvents="none" />}
                  {hb > 0 && <path d={roundedTop(cx + 1, top + plotH - hb, bw, hb, 3)} fill="url(#hatch)" pointerEvents="none" />}
                  <text x={cx} y={height - 6} textAnchor="middle" fill="var(--muted)" fontSize={11} className="tabular">{d.label}</text>
                </g>
              );
            })}
          </svg>
        )}
        <Tooltip tip={tip} />
      </div>
    </div>
  );
}

/** Liggende stolper med etikett og verdi – for andeler (kanal, leveringstype). */
export function ShareBars({ rows, format }: { rows: { label: string; value: number; sub?: string }[]; format: (v: number) => string }) {
  const total = rows.reduce((s, r) => s + r.value, 0);
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-3">
      {rows.map((r) => {
        const pct = total ? Math.round((r.value / total) * 100) : 0;
        return (
          <li key={r.label}>
            <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
              <span className="text-ink">{r.label}</span>
              <span className="text-muted tabular">
                <span className="font-medium text-ink">{format(r.value)}</span> · {pct} %{r.sub && ` · ${r.sub}`}
              </span>
            </div>
            <div className="h-2 rounded-full bg-card-muted">
              <div className={cn("h-2 rounded-full bg-chart-1", r.value === 0 && "hidden")} style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

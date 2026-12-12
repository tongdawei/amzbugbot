"use client";

import { useId, useMemo, useRef, useState } from "react";
import { formatMXN, PricePoint } from "@/lib/api";

const VIEW_W = 680;
const VIEW_H = 216;
const PAD_L = 72;
const PAD_R = 20;
const PAD_T = 22;
const PAD_B = 34;

const PLOT_W = VIEW_W - PAD_L - PAD_R;
const PLOT_H = VIEW_H - PAD_T - PAD_B;

function formatCompactMXN(value: number): string {
  if (value >= 1000) {
    return `$${Math.round(value).toLocaleString("es-MX")}`;
  }
  return `$${value.toLocaleString("es-MX", { maximumFractionDigits: 0 })}`;
}

function buildSmoothPath(coords: { x: number; y: number }[]): string {
  if (coords.length === 0) return "";
  if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;
  if (coords.length === 2) {
    return `M ${coords[0].x} ${coords[0].y} L ${coords[1].x} ${coords[1].y}`;
  }

  // Monotone-safe Catmull-Rom style cubic curves clamped to prevent overshoot past local min/max
  let d = `M ${coords[0].x.toFixed(2)} ${coords[0].y.toFixed(2)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(0, i - 1)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(coords.length - 1, i + 2)];

    const tension = 0.2;
    let cp1x = p1.x + (p2.x - p0.x) * tension;
    let cp1y = p1.y + (p2.y - p0.y) * tension;
    let cp2x = p2.x - (p3.x - p1.x) * tension;
    let cp2y = p2.y - (p3.y - p1.y) * tension;

    // Clamp control point Y between segment endpoints so the price line never dips below real min or above real max
    const segMinY = Math.min(p1.y, p2.y);
    const segMaxY = Math.max(p1.y, p2.y);
    cp1y = Math.max(segMinY, Math.min(segMaxY, cp1y));
    cp2y = Math.max(segMinY, Math.min(segMaxY, cp2y));

    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

export function PriceHistoryChart({
  points,
  avg30dPrice,
  lowest90dPrice,
}: {
  points: PricePoint[];
  avg30dPrice?: string | number | null;
  lowest90dPrice?: string | number | null;
}) {
  const gradientId = useId();
  const svgRef = useRef<SVGSVGElement | null>(null);

  const sorted = useMemo(
    () =>
      [...points]
        .sort((a, b) => new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime())
        .slice(-24),
    [points]
  );

  const [activeIndex, setActiveIndex] = useState<number>(Math.max(0, sorted.length - 1));

  if (sorted.length === 0) return null;

  const prices = sorted.map((p) => Number(p.price_mxn) || 0);
  const rawMin = Math.min(...prices);
  const rawMax = Math.max(...prices);

  const refAvg =
    avg30dPrice !== undefined && avg30dPrice !== null && Number(avg30dPrice) > 0
      ? Number(avg30dPrice)
      : prices.reduce((acc, n) => acc + n, 0) / prices.length;

  const refLowest =
    lowest90dPrice !== undefined && lowest90dPrice !== null && Number(lowest90dPrice) > 0
      ? Math.min(rawMin, Number(lowest90dPrice))
      : rawMin;

  const domainMinCandidate = Math.min(rawMin, refAvg);
  const domainMaxCandidate = Math.max(rawMax, refAvg);
  const span = Math.max(domainMaxCandidate - domainMinCandidate, Math.max(domainMaxCandidate * 0.08, 10));
  const yMin = Math.max(0, domainMinCandidate - span * 0.14);
  const yMax = domainMaxCandidate + span * 0.14;
  const yRange = Math.max(yMax - yMin, 1);

  const toX = (idx: number) =>
    sorted.length === 1 ? PAD_L + PLOT_W / 2 : PAD_L + (idx / (sorted.length - 1)) * PLOT_W;
  const toY = (val: number) => PAD_T + PLOT_H - ((val - yMin) / yRange) * PLOT_H;

  const coords = sorted.map((pt, idx) => ({
    x: toX(idx),
    y: toY(Number(pt.price_mxn) || 0),
    val: Number(pt.price_mxn) || 0,
    pt,
  }));

  const linePath = buildSmoothPath(coords);
  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(2)} ${(PAD_T + PLOT_H).toFixed(2)} L ${coords[0].x.toFixed(2)} ${(PAD_T + PLOT_H).toFixed(2)} Z`
      : "";

  const clampedIdx = Math.min(activeIndex, sorted.length - 1);
  const activeCoord = coords[clampedIdx];
  const isLowestPoint = activeCoord.val <= rawMin + 0.01;
  const diffVsAvgPct = refAvg > 0 ? Math.round(((activeCoord.val - refAvg) / refAvg) * 100) : 0;

  const lowestIndex = prices.indexOf(rawMin);
  const lowestCoord = coords[lowestIndex];
  const avgY = toY(refAvg);
  const yTicks = [yMax, yMin + yRange / 2, yMin];

  // Pick up to 5 evenly-spaced X-axis date ticks so labels never crowd
  const xTickIndices = Array.from(
    new Set(
      sorted.length <= 5
        ? sorted.map((_, i) => i)
        : [
            0,
            Math.round((sorted.length - 1) * 0.25),
            Math.round((sorted.length - 1) * 0.5),
            Math.round((sorted.length - 1) * 0.75),
            sorted.length - 1,
          ]
    )
  );

  function updateFromPointer(clientX: number) {
    const svg = svgRef.current;
    if (!svg || coords.length <= 1) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * VIEW_W;
    let nearest = 0;
    let minDist = Infinity;
    for (let i = 0; i < coords.length; i++) {
      const dist = Math.abs(coords[i].x - relX);
      if (dist < minDist) {
        minDist = dist;
        nearest = i;
      }
    }
    setActiveIndex(nearest);
  }

  function handleKeyDown(e: React.KeyboardEvent<SVGSVGElement>) {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(0, i - 1));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(sorted.length - 1, i + 1));
    }
  }

  return (
    <div className="space-y-3">
      {/* Live scrubbed readout bar (zero layout shift) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2 tabular-nums">
          <span className="text-lg font-black text-slate-900">
            {formatMXN(activeCoord.pt.price_mxn)}
          </span>
          {isLowestPoint && (
            <span className="rounded-full bg-emerald-100 border border-emerald-200 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
              Mínimo del periodo
            </span>
          )}
          {diffVsAvgPct !== 0 && (
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                diffVsAvgPct < 0
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-amber-50 text-amber-800"
              }`}
            >
              {diffVsAvgPct > 0 ? `+${diffVsAvgPct}%` : `${diffVsAvgPct}%`} vs promedio
            </span>
          )}
        </div>
        <div className="text-xs text-slate-500 tabular-nums">
          {new Date(activeCoord.pt.recorded_at).toLocaleDateString("es-MX", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })}{" "}
          ·{" "}
          <span className="uppercase text-[10px] font-semibold text-slate-400">
            {activeCoord.pt.source}
          </span>
        </div>
      </div>

      {/* Interactive Keepa-style SVG Line + Area Chart */}
      <div className="relative rounded-xl border border-slate-100 bg-gradient-to-b from-slate-50/60 to-white px-2 pt-2 pb-1">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          role="img"
          tabIndex={0}
          aria-label={`Gráfica de historial de precios. Precio seleccionado: ${formatMXN(activeCoord.pt.price_mxn)}. Usa flechas izquierda y derecha para recorrer fechas.`}
          onMouseMove={(e) => updateFromPointer(e.clientX)}
          onClick={(e) => updateFromPointer(e.clientX)}
          onTouchMove={(e) => {
            if (e.touches[0]) updateFromPointer(e.touches[0].clientX);
          }}
          onKeyDown={handleKeyDown}
          className="w-full h-48 sm:h-56 select-none touch-pan-y cursor-crosshair focus:outline-none rounded-lg"
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0A5C43" stopOpacity="0.22" />
              <stop offset="85%" stopColor="#0A5C43" stopOpacity="0.03" />
              <stop offset="100%" stopColor="#0A5C43" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Horizontal Y-axis gridlines & labels */}
          {yTicks.map((tickVal, idx) => {
            const y = toY(tickVal);
            return (
              <g key={idx}>
                <line
                  x1={PAD_L}
                  x2={VIEW_W - PAD_R}
                  y1={y}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeWidth="1"
                  strokeDasharray={idx === 2 ? undefined : "3 4"}
                />
                <text
                  x={PAD_L - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 text-[11px] font-medium"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  {formatCompactMXN(tickVal)}
                </text>
              </g>
            );
          })}

          {/* 30d Average reference line */}
          {refAvg > 0 && (() => {
            const lastY = coords[coords.length - 1]?.y ?? avgY;
            const placeBelow = lastY <= avgY;
            const rectY = placeBelow ? avgY + 4 : avgY - 19;
            const textY = placeBelow ? avgY + 15 : avgY - 8;
            return (
              <g>
                <line
                  x1={PAD_L}
                  x2={VIEW_W - PAD_R}
                  y1={avgY}
                  y2={avgY}
                  stroke="#94a3b8"
                  strokeWidth="1.25"
                  strokeDasharray="5 5"
                />
                <rect
                  x={VIEW_W - PAD_R - 92}
                  y={rectY}
                  width="92"
                  height="15"
                  rx="4"
                  fill="#ffffff"
                  fillOpacity="0.92"
                />
                <text
                  x={VIEW_W - PAD_R - 4}
                  y={textY}
                  textAnchor="end"
                  className="fill-slate-500 text-[10px] font-semibold"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  Prom: {formatCompactMXN(refAvg)}
                </text>
              </g>
            );
          })()}

          {/* Soft emerald gradient fill under curve */}
          {areaPath && (
            <path d={areaPath} fill={`url(#${gradientId})`} className="chart-area-fade" />
          )}

          {/* Animated price curve */}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke="#0A5C43"
              strokeWidth="2.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={1}
              className="chart-line-draw"
            />
          )}

          {/* Passive data nodes */}
          {coords.map((c, idx) => (
            <circle
              key={idx}
              cx={c.x}
              cy={c.y}
              r={idx === lowestIndex ? 4 : 2.75}
              fill={idx === lowestIndex ? "#0A5C43" : "#ffffff"}
              stroke="#0A5C43"
              strokeWidth="1.75"
              style={{ animationDelay: `${180 + Math.min(idx, 10) * 30}ms` }}
              className="chart-dot-pop"
            />
          ))}

          {/* Pinned lowest-price subtle indicator */}
          {lowestCoord && lowestIndex !== clampedIdx && (
            <circle
              cx={lowestCoord.x}
              cy={lowestCoord.y}
              r="7"
              fill="#0A5C43"
              fillOpacity="0.16"
            />
          )}

          {/* Interactive vertical crosshair + active glowing node */}
          <line
            x1={activeCoord.x}
            x2={activeCoord.x}
            y1={PAD_T}
            y2={PAD_T + PLOT_H}
            stroke="#0A5C43"
            strokeOpacity="0.45"
            strokeWidth="1.25"
            strokeDasharray="3 3"
            className="transition-[x1,x2] duration-100"
          />
          <circle
            cx={activeCoord.x}
            cy={activeCoord.y}
            r="9"
            fill="#DDF65E"
            fillOpacity="0.45"
          />
          <circle
            cx={activeCoord.x}
            cy={activeCoord.y}
            r="4.75"
            fill="#0A5C43"
            stroke="#ffffff"
            strokeWidth="2.25"
          />

          {/* X-axis date ticks */}
          {xTickIndices.map((idx) => {
            const c = coords[idx];
            const isActive = idx === clampedIdx;
            return (
              <text
                key={idx}
                x={c.x}
                y={VIEW_H - 10}
                textAnchor={
                  idx === 0 ? "start" : idx === sorted.length - 1 ? "end" : "middle"
                }
                className={`text-[11px] ${
                  isActive ? "fill-slate-900 font-bold" : "fill-slate-400 font-medium"
                }`}
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {new Date(c.pt.recorded_at).toLocaleDateString("es-MX", {
                  day: "2-digit",
                  month: "short",
                })}
              </text>
            );
          })}
        </svg>
      </div>

      {/* Compact legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 tabular-nums px-0.5">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-600" />
            Mínimo: <strong className="text-emerald-700">{formatMXN(refLowest)}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 border-t border-dashed border-slate-400" />
            Promedio: <strong className="text-slate-700">{formatMXN(refAvg)}</strong>
          </span>
          <span>
            Máximo: <strong className="text-slate-700">{formatMXN(rawMax)}</strong>
          </span>
        </div>
        <span className="text-slate-400">Desliza sobre la línea para ver cada fecha</span>
      </div>
    </div>
  );
}

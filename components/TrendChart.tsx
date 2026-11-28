"use client";

import type { TrendData } from "@/lib/trends";

const W = 960;
const H = 400;
const PAD = { left: 80, right: 72, top: 20, bottom: 48 };

function ticks(min: number, max: number, count: number): number[] {
  const step = (max - min) / (count - 1);
  return Array.from({ length: count }, (_, i) => min + i * step);
}

export default function TrendChart({ data }: { data: TrendData }) {
  const all = data.series.flatMap((s) => s.points);
  if (all.length === 0) {
    return <div className="trend-empty">No data in the last 24 hours.</div>;
  }

  const tMin = Math.min(...all.map((p) => p.t));
  const tMax = Math.max(...all.map((p) => p.t)) || tMin + 1;
  let vMin = Math.min(...all.map((p) => p.v));
  let vMax = Math.max(...all.map((p) => p.v));
  if (vMax === vMin) {
    vMin -= 1;
    vMax += 1;
  } else {
    const pad = (vMax - vMin) * 0.08;
    vMin -= pad;
    vMax += pad;
  }

  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const x = (t: number) => PAD.left + ((t - tMin) / (tMax - tMin)) * innerW;
  const y = (v: number) => PAD.top + (1 - (v - vMin) / (vMax - vMin)) * innerH;

  const span = vMax - vMin;
  const decimals = span < 2 ? 2 : span < 20 ? 1 : 0;
  const yTicks = ticks(vMin, vMax, 5);
  const xTicks = ticks(tMin, tMax, 6);

  // Show dates on the x-axis when the range is longer than a day, otherwise times.
  const multiDay = tMax - tMin > 24 * 60 * 60 * 1000;
  const formatX = (t: number) =>
    multiDay
      ? new Date(t).toLocaleDateString("en-US", { weekday: "short", month: "numeric", day: "numeric" })
      : new Date(t).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} className="trend-svg" role="img" aria-label={`${data.title} trend`}>
        {yTicks.map((v) => (
          <g key={`y${v}`}>
            <text x={PAD.left - 10} y={y(v)} textAnchor="end" dominantBaseline="middle" className="axis-text">
              {v.toFixed(decimals)}
            </text>
          </g>
        ))}
        {(data.night ?? []).map((n) => {
          const x0 = Math.max(PAD.left, x(n.start));
          const x1 = Math.min(W - PAD.right, x(n.end));
          if (x1 <= x0) return null;
          return (
            <rect
              key={`n${n.start}`}
              x={x0}
              y={PAD.top}
              width={x1 - x0}
              height={innerH}
              className="night-band"
            />
          );
        })}
        {xTicks.map((t) => (
          <text key={`x${t}`} x={x(t)} y={H - PAD.bottom + 28} textAnchor="middle" className="axis-text">
            {formatX(t)}
          </text>
        ))}
        {yTicks.map((v) => (
          <line
            key={`g${v}`}
            x1={PAD.left}
            x2={W - PAD.right}
            y1={y(v)}
            y2={y(v)}
            className="grid-line"
          />
        ))}
        {data.series.map(
          (s) =>
            s.points.length > 0 && (
              <polyline
                key={s.label}
                fill="none"
                stroke={s.color}
                strokeWidth={2.5}
                strokeLinejoin="round"
                points={s.points.map((p) => `${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ")}
              />
            ),
        )}
      </svg>
      <div className="trend-legend">
        {data.series.map((s) => {
          const last = s.points[s.points.length - 1];
          return (
            <div key={s.label} className="legend-item">
              <span className="legend-swatch" style={{ background: s.color }} />
              <span>{s.label}:</span>
              <strong>{last ? `${last.v.toFixed(decimals)} ${data.unit}` : "--"}</strong>
            </div>
          );
        })}
      </div>
    </>
  );
}

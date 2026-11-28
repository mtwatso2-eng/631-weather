import { fmt } from "./format";


// Rounded so server and browser render identical SVG attributes (avoids hydration mismatches).
function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = (deg * Math.PI) / 180;
  const x = cx + r * Math.sin(rad);
  const y = cy - r * Math.cos(rad);
  return { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 };
}

export function WindDial({ speed, peak }: { speed: number | null; peak: number | null }) {
  const size = 310;
  const c = size / 2;
  const ticks = [];
  for (let i = 0; i < 120; i++) {
    const a = i * 3;
    const major = i % 10 === 0;
    const outer = polar(c, c, 150, a);
    const inner = polar(c, c, major ? 136 : 143, a);
    ticks.push(
      <line
        key={i}
        x1={outer.x}
        y1={outer.y}
        x2={inner.x}
        y2={inner.y}
        stroke={major ? "#888" : "#bbb"}
        strokeWidth={major ? 2 : 1}
      />,
    );
  }
  return (
    <div className="dial-wrap" style={{ width: size, height: size }}>
      <svg className="dial-svg" width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {ticks}
        <circle cx={c} cy={c} r={118} fill="none" stroke="#e8c140" strokeWidth={8} />
      </svg>
      <div className="dial-center">
        <div className="dial-speed">{fmt(speed)}</div>
        <div className="dial-unit">mph</div>
        <div className="dial-peak-label">Today&apos;s Peak:</div>
        <div className="dial-peak">{fmt(peak)}</div>
      </div>
    </div>
  );
}

export function PressureGauge({ value }: { value: number | null }) {
  const size = 330;
  const c = size / 2;
  const R = 160;
  // Scale runs 28 → 32 inHg; the angle is set so 30 sits at the top.
  const angle = (v: number) => (v - 30) * 67.5;

  const elements = [];
  for (let i = 0; i <= 80; i++) {
    const v = 28 + i * 0.05;
    const major = i % 10 === 0;
    const a = angle(v);
    const outer = polar(c, c, R, a);
    const inner = polar(c, c, R - (major ? 20 : 9), a);
    elements.push(
      <line
        key={`t${i}`}
        x1={outer.x}
        y1={outer.y}
        x2={inner.x}
        y2={inner.y}
        stroke={major ? "#888" : "#c8c8c8"}
        strokeWidth={major ? 2.5 : 1}
      />,
    );
    if (major) {
      const label = polar(c, c, R - 40, a);
      elements.push(
        <text
          key={`l${i}`}
          x={label.x}
          y={label.y}
          fontSize="15"
          fill="#666"
          textAnchor="middle"
          dominantBaseline="middle"
        >
          {String(Number(v.toFixed(2)))}
        </text>,
      );
    }
  }

  const clamped = value === null ? 30 : Math.min(32, Math.max(28, value));
  const needle = polar(c, c, R - 30, angle(clamped));

  return (
    <div className="gauge-wrap">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={c} cy={c} r={R + 2} fill="none" stroke="#e5e5e5" strokeWidth={3} />
        {elements}
        <line x1={c} y1={c} x2={needle.x} y2={needle.y} stroke="#222" strokeWidth={4} strokeLinecap="round" />
        <circle cx={c} cy={c} r={10} fill="#222" />
      </svg>
      <div className="gauge-value">
        {fmt(value, 2)} <span className="unit-small">inHg</span>
      </div>
    </div>
  );
}

export function Cylinder({ fraction }: { fraction: number }) {
  const h = Math.round(Math.min(1, Math.max(0, fraction)) * 160);
  return (
    <svg width="110" height="190" viewBox="0 0 110 190">
      <rect x="5" y="5" width="100" height="165" rx="10" fill="#f2f2f2" stroke="#d6d6d6" strokeWidth="2" />
      <rect x="5" y={170 - h} width="100" height={h} fill="#c4c4c4" />
      <ellipse cx="55" cy="170" rx="50" ry="12" fill="#b5b5b5" />
    </svg>
  );
}

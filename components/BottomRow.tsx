import type { WeatherReading } from "@/lib/ambient";
import type { TrendId } from "@/lib/trends";
import Card from "./Card";
import { fmt, uvRisk } from "./format";
import { Cylinder, PressureGauge } from "./gauges";

const UV_SWATCHES = ["#f1e0c5", "#c9a27a", "#9a6b43", "#5a3a22"];

// Second row of the dashboard: Rainfall, Pressure, Humidity, Solar Radiation, UV Index.
export default function BottomRow({
  data,
  onOpen,
}: {
  data: WeatherReading | null;
  onOpen: (id: TrendId) => void;
}) {
  return (
    <>
      <Card icon="drop" title="Rainfall" onTitleClick={() => onOpen("rainfall")}>
        <div className="cylinders">
          <Cylinder fraction={data?.rain.rate ?? 0} />
          <Cylinder fraction={data?.rain.day ?? 0} />
          <Cylinder fraction={data?.rain.event ?? 0} />
        </div>
        <div className="rain-row">
          <div className="rain-col">
            <div className="rain-val">
              {fmt(data?.rain.rate, 2)}
              <small>in/hr</small>
            </div>
            <div className="rain-label">Rate</div>
          </div>
          <div className="rain-col">
            <div className="rain-val">
              {fmt(data?.rain.day, 2)}
              <small>in</small>
            </div>
            <div className="rain-label">Day</div>
          </div>
          <div className="rain-col">
            <div className="rain-val">
              {fmt(data?.rain.event, 2)}
              <small>in</small>
            </div>
            <div className="rain-label">Event</div>
          </div>
        </div>
      </Card>

      <Card icon="gauge" title="Pressure" onTitleClick={() => onOpen("pressure")}>
        <PressureGauge value={data?.pressure ?? null} />
      </Card>

      <Card icon="cloud" title="Humidity" onTitleClick={() => onOpen("humidity")}>
        <div className="big-value">
          {fmt(data?.humidity, 0)}
          <sup>%</sup>
        </div>
      </Card>

      <Card icon="sun" title="Solar Radiation" onTitleClick={() => onOpen("solar")}>
        <div className="big-value">
          {fmt(data?.solar.current)}
          <span className="unit-inline">W/m²</span>
        </div>
        <div className="sub-row">
          <div className="sub-item">
            <div className="sub-label">Today&apos;s Peak</div>
            <div className="sub-value">
              {fmt(data?.solar.peak)}
              <small>W/m²</small>
            </div>
          </div>
          <div className="sub-item">
            <div className="sub-label">Today&apos;s Total</div>
            <div className="sub-value">
              {fmt(data?.solar.total, 0)}
              <small>kJ/m²</small>
            </div>
          </div>
        </div>
      </Card>

      <Card icon="sun" title="UV Index" onTitleClick={() => onOpen("uv")}>
        <div className="uv-bar" />
        <div className="uv-value">{fmt(data?.uv, 0)}</div>
        <div className="uv-label">{uvRisk(data?.uv ?? null)}</div>
        <div className="uv-bar" />
        <div className="uv-swatches">
          {UV_SWATCHES.map((c) => (
            <span key={c} className="uv-swatch" style={{ background: c }} />
          ))}
        </div>
      </Card>
    </>
  );
}

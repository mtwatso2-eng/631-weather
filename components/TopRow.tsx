import type { WeatherReading } from "@/lib/ambient";
import type { TrendId } from "@/lib/trends";
import Card from "./Card";
import { cardinal, fmt } from "./format";
import { WindDial } from "./gauges";

// First row of the dashboard: Outdoor, Indoor, Wind, Humidity.
export default function TopRow({
  data,
  onOpen,
}: {
  data: WeatherReading | null;
  onOpen: (id: TrendId) => void;
}) {
  return (
    <>
      <Card icon="tree" title="Outdoor" onTitleClick={() => onOpen("outdoor")}>
        <div className="big-value">
          {fmt(data?.outdoor.temp)}
          <sup>°</sup>
        </div>
        <div className="sub-row">
          <div className="sub-item">
            <div className="sub-label">Dew Point</div>
            <div className="sub-value">
              {fmt(data?.outdoor.dewPoint)}
              <small>°F</small>
            </div>
          </div>
          <div className="sub-item">
            <div className="sub-label">Feels Like</div>
            <div className="sub-value">
              {fmt(data?.outdoor.feelsLike)}
              <small>°F</small>
            </div>
          </div>
        </div>
      </Card>

      <Card icon="house" title="Indoor" onTitleClick={() => onOpen("indoor")}>
        <div className="pair">
          <div className="pair-item">
            <div className="label-lg">Temperature</div>
            <div className="med-value">
              {fmt(data?.indoor.temp)}
              <sup>°F</sup>
            </div>
          </div>
          <div className="pair-item">
            <div className="label-lg">Humidity</div>
            <div className="med-value">
              {fmt(data?.indoor.humidity, 0)}
              <sup>%</sup>
            </div>
          </div>
        </div>
        <div className="sub-row">
          <div className="sub-item">
            <div className="sub-label">Dew Point</div>
            <div className="sub-value">
              {fmt(data?.indoor.dewPoint)}
              <small>°F</small>
            </div>
          </div>
          <div className="sub-item">
            <div className="sub-label">Feels Like</div>
            <div className="sub-value">
              {fmt(data?.indoor.feelsLike)}
              <small>°F</small>
            </div>
          </div>
        </div>
      </Card>

      <Card icon="wind" title="Wind" onTitleClick={() => onOpen("wind")}>
        <WindDial speed={data?.wind.speed ?? null} peak={data?.wind.peak ?? null} />
        <div className="wind-footer">
          <div>
            <div className="label">From</div>
            <div className="value">{cardinal(data?.wind.direction ?? null)}</div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div className="label">Gusts</div>
            <div className="value">
              {fmt(data?.wind.gust)} <span className="unit-small">mph</span>
            </div>
          </div>
        </div>
      </Card>

      <Card icon="cloud" title="Humidity" onTitleClick={() => onOpen("humidity")}>
        <div className="big-value">
          {fmt(data?.humidity, 0)}
          <sup>%</sup>
        </div>
      </Card>
    </>
  );
}

import type { AmbientObservation } from "@/lib/ambient";

export type TrendId = "outdoor" | "wind" | "rainfall" | "pressure" | "solar" | "humidity" | "uv" | "indoor";

export const TREND_IDS: TrendId[] = ["outdoor", "wind", "rainfall", "pressure", "solar", "humidity", "uv", "indoor"];

export interface TrendPoint {
  t: number; // epoch ms
  v: number;
}

export interface TrendSeries {
  label: string;
  color: string;
  points: TrendPoint[];
}

// A nighttime period in epoch ms, used to shade the chart background.
export interface NightSpan {
  start: number;
  end: number;
}

export interface TrendData {
  id: TrendId;
  title: string;
  unit: string;
  series: TrendSeries[];
  night?: NightSpan[];
}

// Turns one observation field into a sorted list of points, skipping missing values.
function series(obs: AmbientObservation[], field: string, label: string, color: string): TrendSeries {
  const points: TrendPoint[] = [];
  for (const o of obs) {
    const v = o[field];
    if (typeof v === "number" && Number.isFinite(v)) points.push({ t: o.dateutc, v });
  }
  points.sort((a, b) => a.t - b.t);
  return { label, color, points };
}

// Outdoor and indoor temperature on one plot, as two lines. Dew point is not plotted.
export function buildOutdoorTrend(obs: AmbientObservation[]): TrendData {
  return {
    id: "outdoor",
    title: "Temperature",
    unit: "°F",
    series: [series(obs, "tempf", "Outdoor", "#4a9bd5"), series(obs, "tempinf", "Indoor", "#e8a317")],
  };
}

export function buildWindTrend(obs: AmbientObservation[]): TrendData {
  return {
    id: "wind",
    title: "Wind",
    unit: "mph",
    series: [series(obs, "windspeedmph", "Wind speed", "#4a9bd5"), series(obs, "windgustmph", "Gusts", "#e8c140")],
  };
}

export function buildRainfallTrend(obs: AmbientObservation[]): TrendData {
  return {
    id: "rainfall",
    title: "Rainfall",
    unit: "in",
    series: [
      series(obs, "hourlyrainin", "Rate (in/hr)", "#4a9bd5"),
      series(obs, "dailyrainin", "Day total (in)", "#2f6f9f"),
    ],
  };
}

export function buildPressureTrend(obs: AmbientObservation[]): TrendData {
  return {
    id: "pressure",
    title: "Pressure",
    unit: "inHg",
    series: [series(obs, "baromrelin", "Pressure", "#4a9bd5")],
  };
}

export function buildSolarTrend(obs: AmbientObservation[]): TrendData {
  return {
    id: "solar",
    title: "Solar Radiation",
    unit: "W/m²",
    series: [series(obs, "solarradiation", "Solar radiation", "#e8a317")],
  };
}

export function buildHumidityTrend(obs: AmbientObservation[]): TrendData {
  return {
    id: "humidity",
    title: "Humidity",
    unit: "%",
    series: [series(obs, "humidity", "Humidity", "#4a9bd5")],
  };
}

export function buildUvTrend(obs: AmbientObservation[]): TrendData {
  return {
    id: "uv",
    title: "UV Index",
    unit: "index",
    series: [series(obs, "uv", "UV index", "#9a6b43")],
  };
}

// Indoor-only temperature trend, with dew point removed.
export function buildIndoorTrend(obs: AmbientObservation[]): TrendData {
  return {
    id: "indoor",
    title: "Indoor",
    unit: "°F",
    series: [series(obs, "tempinf", "Temperature", "#4a9bd5")],
  };
}

const BUILDERS: Record<TrendId, (obs: AmbientObservation[]) => TrendData> = {
  outdoor: buildOutdoorTrend,
  wind: buildWindTrend,
  rainfall: buildRainfallTrend,
  pressure: buildPressureTrend,
  solar: buildSolarTrend,
  humidity: buildHumidityTrend,
  uv: buildUvTrend,
  indoor: buildIndoorTrend,
};

export function buildTrend(id: TrendId, obs: AmbientObservation[]): TrendData {
  return BUILDERS[id](obs);
}

export function isTrendId(value: string | null): value is TrendId {
  return value !== null && (TREND_IDS as string[]).includes(value);
}

const CARDINALS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

export function fmt(value: number | null | undefined, digits = 1): string {
  return value === null || value === undefined ? "--" : value.toFixed(digits);
}

export function cardinal(deg: number | null): string {
  if (deg === null) return "--";
  return CARDINALS[Math.round(deg / 45) % 8];
}

export function uvRisk(uv: number | null): string {
  if (uv === null) return "--";
  if (uv < 3) return "LOW RISK";
  if (uv < 6) return "MODERATE RISK";
  if (uv < 8) return "HIGH RISK";
  if (uv < 11) return "VERY HIGH RISK";
  return "EXTREME RISK";
}

export function formatUpdated(ms: number): string {
  return new Date(ms).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

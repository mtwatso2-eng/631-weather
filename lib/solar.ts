import type { NightSpan } from "@/lib/trends";

// Station location, used for sunrise/sunset night shading on trend charts.
export const STATION_COORDS = { lat: 39.723251, lon: -119.483327 };

// Sunrise and sunset from the NOAA solar position equations.
// Accurate to a few minutes, which is plenty for shading night hours on a chart.
const DAY_MS = 24 * 60 * 60 * 1000;
const RAD = Math.PI / 180;

interface SunTimes {
  rise: number; // epoch ms
  set: number; // epoch ms
}

// Sunrise and sunset for the UTC calendar day that starts at dayStart (epoch ms).
// Returns null during polar day or polar night, when the sun doesn't cross the horizon.
function sunTimes(dayStart: number, lat: number, lon: number): SunTimes | null {
  const date = new Date(dayStart);
  const startOfYear = Date.UTC(date.getUTCFullYear(), 0, 1);
  const dayOfYear = Math.floor((dayStart - startOfYear) / DAY_MS) + 1;

  // Fractional year, measured at solar noon UTC.
  const gamma = ((2 * Math.PI) / 365) * (dayOfYear - 1 + (12 - 12) / 24);

  const eqTime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));

  const decl =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);

  // Hour angle where the sun's upper limb meets the horizon (90.833° includes refraction).
  const cosHa =
    Math.cos(90.833 * RAD) / (Math.cos(lat * RAD) * Math.cos(decl)) - Math.tan(lat * RAD) * Math.tan(decl);
  if (cosHa < -1 || cosHa > 1) return null;
  const ha = Math.acos(cosHa) / RAD;

  // Minutes after UTC midnight. Longitude is east-positive in this formula.
  const riseMin = 720 - 4 * (lon + ha) - eqTime;
  const setMin = 720 - 4 * (lon - ha) - eqTime;
  return {
    rise: dayStart + riseMin * 60 * 1000,
    set: dayStart + setMin * 60 * 1000,
  };
}

// Night spans (sunset to next sunrise) that overlap [startMs, endMs].
export function nightSpans(startMs: number, endMs: number, lat: number, lon: number): NightSpan[] {
  const spans: NightSpan[] = [];
  const first = Math.floor((startMs - DAY_MS) / DAY_MS) * DAY_MS;
  const last = Math.floor(endMs / DAY_MS) * DAY_MS + DAY_MS;
  for (let day = first; day <= last; day += DAY_MS) {
    const today = sunTimes(day, lat, lon);
    const tomorrow = sunTimes(day + DAY_MS, lat, lon);
    if (today && tomorrow && today.set < tomorrow.rise) {
      spans.push({ start: today.set, end: tomorrow.rise });
    }
  }
  return spans.filter((s) => s.end > startMs && s.start < endMs);
}

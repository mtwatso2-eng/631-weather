import type { AmbientObservation, WeatherReading } from "@/lib/ambient";

// Sample readings for UI testing without Ambient credentials.
// Values roughly match the reference screenshot.
export function getDemoReading(): WeatherReading {
  return {
    updatedAt: Date.now(),
    station: "Demo Station",
    outdoor: { temp: 49.6, dewPoint: 34.1, feelsLike: 49.6 },
    wind: { speed: 1.1, gust: 1.1, direction: 90, peak: 17.2 },
    rain: { rate: 0, day: 0, event: 0 },
    pressure: 30.14,
    humidity: 55,
    solar: { current: 237.7, peak: 237.7, total: 917 },
    uv: 2,
    indoor: { temp: 45.9, humidity: 51, dewPoint: 28.8, feelsLike: 45.9 },
  };
}

// Location used for demo night shading. Replace with your station's coordinates if desired.
export const DEMO_COORDS = { lat: 40.0, lon: -105.3 };

// Synthetic 7 days of 5-minute observations so trend charts work in demo mode.
export function getDemoObservations(): AmbientObservation[] {
  const now = Date.now();
  const step = 5 * 60 * 1000;
  const out: AmbientObservation[] = [];
  for (let i = 7 * 288 - 1; i >= 0; i--) {
    const t = now - i * step;
    const d = new Date(t);
    const hour = d.getHours() + d.getMinutes() / 60;
    const daySine = Math.sin(((hour - 9) / 24) * 2 * Math.PI);
    const sun = Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI));
    const tempf = 46 + 9 * daySine;
    const tempinf = 70 + 1.5 * Math.sin(((hour - 14) / 24) * 2 * Math.PI);
    out.push({
      dateutc: t,
      tempf,
      feelsLike: tempf,
      dewPoint: tempf - 12,
      humidity: 60 - 15 * daySine,
      windspeedmph: 2 + 2 * Math.abs(Math.sin(i / 7)),
      windgustmph: 4 + 2 * Math.abs(Math.sin(i / 5)),
      winddir: 90,
      hourlyrainin: 0,
      dailyrainin: 0,
      eventrainin: 0,
      baromrelin: 30.12 + 0.04 * Math.sin(i / 40),
      uv: 6 * sun,
      solarradiation: 800 * sun,
      tempinf,
      feelsLikein: tempinf,
      dewPointin: 28.8,
      humidityin: 50,
    });
  }
  return out;
}

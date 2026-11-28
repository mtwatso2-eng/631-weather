// Ambient Weather REST API helper. Runs on the server only.
// GET /v1/devices returns device objects, each with a `lastData` record.
// GET /v1/devices/{mac} returns an array of observation records (history).

export interface AmbientObservation {
  dateutc: number;
  tempf?: number;
  feelsLike?: number;
  dewPoint?: number;
  humidity?: number;
  windspeedmph?: number;
  windgustmph?: number;
  winddir?: number;
  maxdailygust?: number;
  hourlyrainin?: number;
  dailyrainin?: number;
  eventrainin?: number;
  baromrelin?: number;
  uv?: number;
  solarradiation?: number;
  tempinf?: number;
  humidityin?: number;
  feelsLikein?: number;
  dewPointin?: number;
  [key: string]: number | undefined;
}

export interface AmbientDevice {
  macAddress: string;
  info: {
    name?: string;
    location?: string;
    coords?: { coords?: { lat: number; lon: number } };
  };
  lastData: AmbientObservation;
}

export interface WeatherReading {
  updatedAt: number; // epoch ms
  station: string;
  outdoor: {
    temp: number | null;
    dewPoint: number | null;
    feelsLike: number | null;
  };
  wind: {
    speed: number | null;
    gust: number | null;
    direction: number | null;
    peak: number | null;
  };
  rain: {
    rate: number | null;
    day: number | null;
    event: number | null;
  };
  pressure: number | null;
  humidity: number | null;
  solar: {
    current: number | null;
    peak: number | null;
    total: number | null; // kJ/m² for the day
  };
  uv: number | null;
  indoor: {
    temp: number | null;
    humidity: number | null;
    dewPoint: number | null;
    feelsLike: number | null;
  };
}

const AMBIENT_BASE = "https://api.ambientweather.net/v1";

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function requireEnv() {
  const mac = process.env.AMBIENT_MAC_ADDRESS;
  const appKey = process.env.AMBIENT_APPLICATION_KEY;
  const apiKey = process.env.AMBIENT_API_KEY;
  if (!mac || !appKey || !apiKey) {
    throw new Error(
      "Missing AMBIENT_MAC_ADDRESS, AMBIENT_APPLICATION_KEY, or AMBIENT_API_KEY environment variable.",
    );
  }
  return { mac, appKey, apiKey };
}

async function ambientGet<T>(path: string, params: Record<string, string>): Promise<T> {
  const { appKey, apiKey } = requireEnv();
  const qs = new URLSearchParams({ applicationKey: appKey, apiKey, ...params });
  const res = await fetch(`${AMBIENT_BASE}${path}?${qs.toString()}`, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Ambient API responded with HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

export async function fetchLatestDevice(): Promise<AmbientDevice> {
  const { mac } = requireEnv();
  const devices = await ambientGet<AmbientDevice[]>("/devices", {});
  const device = devices.find((d) => d.macAddress === mac);
  if (!device) {
    throw new Error(`No device with MAC ${mac} was found on this Ambient account.`);
  }
  return device;
}

// Fetches today's observations to compute the day's solar peak and total.
export async function fetchTodayObservations(): Promise<AmbientObservation[]> {
  const { mac } = requireEnv();
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const records = await ambientGet<AmbientObservation[]>(
    `/devices/${encodeURIComponent(mac)}`,
    { endDate: String(Date.now()), limit: "288" },
  );
  return records.filter((r) => r.dateutc >= startOfDay.getTime());
}

const TREND_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
// Upper bound on requests. A page covers about a day when the station reports every
// 5 minutes; gaps in uploads make pages cover less time, so more pages are needed.
const MAX_PAGES = 40;
const PAGE_SIZE = 288;
// Pause between history requests so we stay under Ambient's rate limit.
const PAGE_DELAY_MS = 1500;
const MAX_RETRIES_ON_429 = 3;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Fetches one page of history ending at endDate, retrying if Ambient rate-limits us.
async function fetchHistoryPage(mac: string, endDate: number): Promise<AmbientObservation[]> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await ambientGet<AmbientObservation[]>(`/devices/${encodeURIComponent(mac)}`, {
        endDate: String(endDate),
        limit: String(PAGE_SIZE),
      });
    } catch (error) {
      const rateLimited = error instanceof Error && error.message.includes("HTTP 429");
      if (!rateLimited || attempt >= MAX_RETRIES_ON_429) throw error;
      await sleep(PAGE_DELAY_MS * (attempt + 2));
    }
  }
}

// Fetches the last 7 days of observations. Each request returns up to 288 records ending
// at endDate, so this walks backward one page at a time. It stops only when a page is
// empty or the window is covered, never because a page came back short (gaps are normal).
export async function fetchRecentObservations(): Promise<AmbientObservation[]> {
  const { mac } = requireEnv();
  const now = Date.now();
  const cutoff = now - TREND_WINDOW_MS;
  const collected: AmbientObservation[] = [];
  let endDate = now;

  for (let page = 0; page < MAX_PAGES; page++) {
    const records = await fetchHistoryPage(mac, endDate);
    if (records.length === 0) break;

    collected.push(...records);
    const oldest = Math.min(...records.map((r) => r.dateutc));
    if (oldest <= cutoff) break;

    // Guard against no progress, which would otherwise loop on the same page.
    if (oldest - 1 >= endDate) break;
    endDate = oldest - 1;
    await sleep(PAGE_DELAY_MS);
  }

  // Remove duplicates that can appear at page boundaries, then trim to the window.
  const byTime = new Map<number, AmbientObservation>();
  for (const r of collected) {
    if (r.dateutc >= cutoff) byTime.set(r.dateutc, r);
  }
  return [...byTime.values()];
}

export function toReading(
  device: AmbientDevice,
  today: AmbientObservation[],
): WeatherReading {
  const d = device.lastData;

  // Solar total: integrate W/m² over time (5-minute intervals) → kJ/m².
  // Each sample contributes W/m² * seconds / 1000 = kJ/m².
  const sorted = [...today].sort((a, b) => a.dateutc - b.dateutc);
  let solarPeak: number | null = null;
  let solarTotal: number | null = null;
  for (let i = 0; i < sorted.length; i++) {
    const w = num(sorted[i].solarradiation);
    if (w === null) continue;
    solarPeak = solarPeak === null ? w : Math.max(solarPeak, w);
    const dt =
      i + 1 < sorted.length ? (sorted[i + 1].dateutc - sorted[i].dateutc) / 1000 : 0;
    solarTotal = (solarTotal ?? 0) + (w * dt) / 1000;
  }

  return {
    updatedAt: d.dateutc,
    station: device.info?.name ?? "Weather Station",
    outdoor: {
      temp: num(d.tempf),
      dewPoint: num(d.dewPoint),
      feelsLike: num(d.feelsLike),
    },
    wind: {
      speed: num(d.windspeedmph),
      gust: num(d.windgustmph),
      direction: num(d.winddir),
      peak: num(d.maxdailygust),
    },
    rain: {
      rate: num(d.hourlyrainin),
      day: num(d.dailyrainin),
      event: num(d.eventrainin),
    },
    pressure: num(d.baromrelin),
    humidity: num(d.humidity),
    solar: {
      current: num(d.solarradiation),
      peak: solarPeak,
      total: solarTotal === null ? null : Math.round(solarTotal * 10) / 10,
    },
    uv: num(d.uv),
    indoor: {
      temp: num(d.tempinf),
      humidity: num(d.humidityin),
      dewPoint: num(d.dewPointin),
      feelsLike: num(d.feelsLikein),
    },
  };
}

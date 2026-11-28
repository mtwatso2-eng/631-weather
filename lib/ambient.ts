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
  info: { name?: string; location?: string };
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

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Ambient allows 1 request/second per apiKey; bursts return HTTP 429. Every call goes
// through this queue so requests run one at a time, at least MIN_GAP_MS apart.
const MIN_GAP_MS = 1100;
let queueTail: Promise<unknown> = Promise.resolve();
let lastRequestAt = 0;

function paced<T>(task: () => Promise<T>): Promise<T> {
  const run = async () => {
    const wait = lastRequestAt + MIN_GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastRequestAt = Date.now();
    return task();
  };
  const result = queueTail.then(run, run);
  queueTail = result.catch(() => undefined);
  return result;
}

async function ambientGet<T>(path: string, params: Record<string, string>): Promise<T> {
  const { appKey, apiKey } = requireEnv();
  const qs = new URLSearchParams({ applicationKey: appKey, apiKey, ...params });
  return paced(async () => {
    const res = await fetch(`${AMBIENT_BASE}${path}?${qs.toString()}`, { cache: "no-store" });
    if (!res.ok) {
      throw new Error(`Ambient API responded with HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  });
}

// The device list changes slowly, so it's cached briefly to avoid a request per dashboard poll.
const DEVICE_CACHE_MS = 60 * 1000;
let deviceCache: { device: AmbientDevice; fetchedAt: number } | null = null;

export async function fetchLatestDevice(): Promise<AmbientDevice> {
  const { mac } = requireEnv();
  if (deviceCache && Date.now() - deviceCache.fetchedAt < DEVICE_CACHE_MS) {
    return deviceCache.device;
  }
  const devices = await ambientGet<AmbientDevice[]>("/devices", {});
  const device = devices.find((d) => d.macAddress === mac);
  if (!device) {
    throw new Error(`No device with MAC ${mac} was found on this Ambient account.`);
  }
  deviceCache = { device, fetchedAt: Date.now() };
  return device;
}

// Today's observations, taken from the shared history cache (no extra requests).
export async function fetchTodayObservations(): Promise<AmbientObservation[]> {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const all = await fetchRecentObservations();
  return all.filter((r) => r.dateutc >= startOfDay.getTime());
}

const TREND_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const PAGE_SIZE = 288;
const MAX_BACKFILL_PAGES = 40;
const MAX_RETRIES_ON_429 = 3;
// Re-fetch the newest page at most this often. Each refresh costs one request.
const HISTORY_CACHE_MS = 5 * 60 * 1000;

interface HistoryCache {
  byTime: Map<number, AmbientObservation>;
  fetchedAt: number;
}
let historyCache: HistoryCache | null = null;
let historyInflight: Promise<AmbientObservation[]> | null = null;

// Fetches one page of history ending at endDate, retrying if Ambient still rate-limits us.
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
      await sleep(MIN_GAP_MS * (attempt + 2));
    }
  }
}

// Cold start: page backward through the full window. Warm: fetch only the newest page.
async function loadHistory(mac: string): Promise<AmbientObservation[]> {
  const now = Date.now();
  const cutoff = now - TREND_WINDOW_MS;

  const newest = historyCache ? Math.max(0, ...historyCache.byTime.keys()) : 0;
  // If the cache is missing or older than one page (~1 day), a newest-page fetch would leave a gap.
  const needsBackfill = !historyCache || newest < now - DAY_MS;

  if (needsBackfill) {
    const byTime = new Map<number, AmbientObservation>();
    let endDate = now;
    for (let page = 0; page < MAX_BACKFILL_PAGES; page++) {
      const records = await fetchHistoryPage(mac, endDate);
      if (records.length === 0) break;
      for (const r of records) byTime.set(r.dateutc, r);
      const oldest = Math.min(...records.map((r) => r.dateutc));
      if (oldest <= cutoff || oldest - 1 >= endDate) break;
      endDate = oldest - 1;
    }
    historyCache = { byTime, fetchedAt: now };
  }

  const cache = historyCache;
  if (!cache) return [];
  if (!needsBackfill && now - cache.fetchedAt >= HISTORY_CACHE_MS) {
    const records = await fetchHistoryPage(mac, now);
    for (const r of records) cache.byTime.set(r.dateutc, r);
    cache.fetchedAt = now;
  }

  // Drop anything outside the window so the cache doesn't grow without bound.
  for (const t of cache.byTime.keys()) {
    if (t < cutoff) cache.byTime.delete(t);
  }
  return [...cache.byTime.values()];
}

// Fetches the last 7 days of observations. Each request returns up to 288 records ending
// at endDate, so this walks backward one page at a time. It stops only when a page is
// empty or the window is covered, never because a page came back short (gaps are normal).
// Concurrent callers share one in-flight load, so a burst of requests produces one set of calls.
export function fetchRecentObservations(): Promise<AmbientObservation[]> {
  const { mac } = requireEnv();
  if (!historyInflight) {
    historyInflight = loadHistory(mac).finally(() => {
      historyInflight = null;
    });
  }
  return historyInflight;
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

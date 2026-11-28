import { NextResponse } from "next/server";
import { fetchLatestDevice, fetchRecentObservations } from "@/lib/ambient";
import { DEMO_COORDS, getDemoObservations } from "@/lib/demo";
import { nightSpans } from "@/lib/solar";
import { buildTrend, isTrendId } from "@/lib/trends";

export const dynamic = "force-dynamic";
// Paging through 7 days of history takes several sequential requests.
export const maxDuration = 60;

// GET /api/history?reading=outdoor → 7-day trend data for one reading.
export async function GET(request: Request) {
  const reading = new URL(request.url).searchParams.get("reading");
  if (!isTrendId(reading)) {
    return NextResponse.json({ error: "Unknown or missing reading." }, { status: 400 });
  }

  try {
    const demo = process.env.DEMO_MODE === "true";
    const observations = demo ? getDemoObservations() : await fetchRecentObservations();

    // Night shading needs the station's location. In live mode, skip shading rather than
    // guess a location if Ambient doesn't return coordinates.
    let coords: { lat: number; lon: number } | null = demo ? DEMO_COORDS : null;
    if (!demo) {
      const device = await fetchLatestDevice();
      const c = device.info?.coords?.coords;
      if (c && Number.isFinite(c.lat) && Number.isFinite(c.lon)) coords = { lat: c.lat, lon: c.lon };
    }

    const trend = buildTrend(reading, observations);
    const times = observations.map((o) => o.dateutc);
    if (coords && times.length > 0) {
      trend.night = nightSpans(Math.min(...times), Math.max(...times), coords.lat, coords.lon);
    }

    return NextResponse.json(trend, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

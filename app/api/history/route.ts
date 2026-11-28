import { NextResponse } from "next/server";
import { fetchRecentObservations } from "@/lib/ambient";
import { getDemoObservations } from "@/lib/demo";
import { STATION_COORDS, nightSpans } from "@/lib/solar";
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
    const observations =
      process.env.DEMO_MODE === "true" ? getDemoObservations() : await fetchRecentObservations();

    const trend = buildTrend(reading, observations);
    const times = observations.map((o) => o.dateutc);
    if (times.length > 0) {
      trend.night = nightSpans(
        Math.min(...times),
        Math.max(...times),
        STATION_COORDS.lat,
        STATION_COORDS.lon,
      );
    }

    return NextResponse.json(trend, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

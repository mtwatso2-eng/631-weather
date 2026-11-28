import { NextResponse } from "next/server";
import { fetchRecentObservations } from "@/lib/ambient";
import { getDemoObservations } from "@/lib/demo";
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
    return NextResponse.json(buildTrend(reading, observations), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

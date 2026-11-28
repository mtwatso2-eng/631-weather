import { NextResponse } from "next/server";
import { fetchLatestDevice, fetchTodayObservations, toReading } from "@/lib/ambient";
import { getDemoReading } from "@/lib/demo";

export const dynamic = "force-dynamic";

export async function GET() {
  // DEMO_MODE=true returns sample data so the UI can be tested without Ambient keys.
  // Never set this in Vercel production.
  if (process.env.DEMO_MODE === "true") {
    return NextResponse.json(getDemoReading(), {
      headers: { "Cache-Control": "no-store" },
    });
  }

  try {
    const [device, today] = await Promise.all([fetchLatestDevice(), fetchTodayObservations()]);
    return NextResponse.json(toReading(device, today), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

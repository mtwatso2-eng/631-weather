"use client";

import { useCallback, useEffect, useState } from "react";
import type { WeatherReading } from "@/lib/ambient";
import type { TrendId } from "@/lib/trends";
import BottomRow from "./BottomRow";
import { formatUpdated } from "./format";
import TopRow from "./TopRow";
import TrendModal from "./TrendModal";

const REFRESH_MS = 60_000;

export default function Dashboard() {
  const [data, setData] = useState<WeatherReading | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeTrend, setActiveTrend] = useState<TrendId | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/weather", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? `Request failed (HTTP ${res.status})`);
      setData(json as WeatherReading);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load weather data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, REFRESH_MS);
    return () => clearInterval(id);
  }, [load]);

  return (
    <main className="page">
      <div className="topbar">
        <div className="updated">{data ? `Last updated ${formatUpdated(data.updatedAt)}` : "Loading…"}</div>
        <button className="refresh-btn" onClick={load} disabled={loading}>
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      {error && <div className="error-banner">{error}</div>}

      <div className="grid">
        <TopRow data={data} onOpen={setActiveTrend} />
        <BottomRow data={data} onOpen={setActiveTrend} />
      </div>

      {activeTrend && <TrendModal id={activeTrend} onClose={() => setActiveTrend(null)} />}
    </main>
  );
}

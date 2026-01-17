"use client";

import React, { useMemo, useState } from "react";

type ApiResponse =
  | {
      overall: {
        ticker: string;
        avgScore: number;
        label: "Bullish" | "Bearish" | "Neutral";
        articlesUsed: number;
        articlesReturned: number;
      };
      articles: Array<{
        title: string;
        url: string;
        time_published: string;
        source: string;
        summary: string;
        score: number | null;
        label: string;
      }>;
    }
  | { error: string; ticker?: string; detail?: string };

function fmtScore(n: number) {
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(3)}`;
}

export default function Page() {
  const [ticker, setTicker] = useState("");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<ApiResponse | null>(null);

  const sentimentClass = useMemo(() => {
    if (!data || "error" in data) return "text-slate-200";
    if (data.overall.label === "Bullish") return "text-green-400";
    if (data.overall.label === "Bearish") return "text-red-400";
    return "text-yellow-300";
  }, [data]);

  async function analyze() {
    const t = ticker.trim().toUpperCase();
    if (!t) return;

    setLoading(true);
    setData(null);

    try {
      const r = await fetch(
        `/api/sentiment?ticker=${encodeURIComponent(t)}&limit=50`,
        {
          cache: "no-store",
        },
      );
      const json = (await r.json()) as ApiResponse;
      setData(json);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 px-4 py-10">
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <header className="space-y-2">
          <h1 className="text-2xl font-semibold">
            Stock Sentiment (News-Based)
          </h1>
          <p className="text-sm text-slate-400">
            Sentiment derived from Alpha Vantage market news + sentiment
            metadata, aggregated across recent articles.
          </p>
        </header>

        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
          <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
            <label className="flex-1 text-sm">
              Ticker
              <input
                value={ticker}
                onChange={(e) => setTicker(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2"
                placeholder="Enter Ticker Symbol (e.g. AAPL)"
              />
            </label>

            <button
              onClick={analyze}
              disabled={loading}
              className="rounded-md bg-sky-600 px-4 py-2 text-sm font-medium disabled:opacity-60"
            >
              {loading ? "Loading…" : "Analyze"}
            </button>
          </div>

          {!data && !loading && (
            <p className="text-sm text-slate-400">
              Run analysis to view results.
            </p>
          )}

          {data && "error" in data && (
            <div className="rounded-xl border border-red-900/60 bg-red-950/40 p-3">
              <p className="text-sm text-red-200">Error: {data.error}</p>
              {data.detail ? (
                <p className="text-xs text-red-300 mt-1">{data.detail}</p>
              ) : null}
            </div>
          )}

          {data && !("error" in data) && (
            <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4 space-y-2">
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="text-xs uppercase tracking-wide text-slate-500">
                  Overall
                </span>
                <span className={`text-xl font-bold ${sentimentClass}`}>
                  {data.overall.label}
                </span>
                <span className="text-sm text-slate-300">
                  Score:{" "}
                  <span className="font-mono">
                    {fmtScore(data.overall.avgScore)}
                  </span>
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Articles used: {data.overall.articlesUsed} (returned:{" "}
                {data.overall.articlesReturned})
              </p>
            </div>
          )}
        </section>

        {data && !("error" in data) && (
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Top Articles</h2>
            <div className="space-y-3">
              {data.articles.map((a, idx) => (
                <article
                  key={a.url + idx}
                  className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4"
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span>{a.source || "Source"}</span>
                    {a.time_published ? <span>•</span> : null}
                    {a.time_published ? (
                      <span className="font-mono">{a.time_published}</span>
                    ) : null}
                    <span>•</span>
                    <span className="font-mono">
                      {a.score == null
                        ? "score: n/a"
                        : `score: ${fmtScore(a.score)}`}
                    </span>
                    <span className="text-slate-300">({a.label})</span>
                  </div>

                  <a
                    href={a.url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 block text-base font-medium hover:underline"
                  >
                    {a.title}
                  </a>

                  {a.summary ? (
                    <p className="mt-2 text-sm text-slate-300">{a.summary}</p>
                  ) : null}
                </article>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

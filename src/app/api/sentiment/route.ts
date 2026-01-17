import { NextResponse } from "next/server";

type AlphaVantageNewsSentimentResponse = {
  feed?: Array<{
    title?: string;
    url?: string;
    time_published?: string;
    overall_sentiment_score?: number | string;
    overall_sentiment_label?: string;
    ticker_sentiment?: Array<{
      ticker?: string;
      ticker_sentiment_score?: number | string;
      ticker_sentiment_label?: string;
    }>;
    summary?: string;
    source?: string;
  }>;
  Information?: string;
  Note?: string;
  "Error Message"?: string;
};

function toNumber(x: unknown): number | null {
  if (typeof x === "number") return Number.isFinite(x) ? x : null;
  if (typeof x === "string") {
    const n = Number(x);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function labelFromScore(score: number): "Bullish" | "Bearish" | "Neutral" {
  // Simple thresholding — tweak anytime
  if (score > 0.15) return "Bullish";
  if (score < -0.15) return "Bearish";
  return "Neutral";
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);

  const rawTicker = (searchParams.get("ticker") ?? "").trim().toUpperCase();
  const ticker = rawTicker.replace(/[^A-Z0-9.:-]/g, ""); // basic sanitization
  const limit = Math.min(
    Math.max(Number(searchParams.get("limit") ?? "50"), 1),
    200,
  );

  if (!ticker) {
    return NextResponse.json(
      { error: "Missing ticker query param, e.g. /api/sentiment?ticker=AAPL" },
      { status: 400 },
    );
  }

  const key = process.env.ALPHAVANTAGE_API_KEY;
  if (!key) {
    return NextResponse.json(
      { error: "Missing ALPHAVANTAGE_API_KEY in .env.local" },
      { status: 500 },
    );
  }

  // Alpha Vantage: function=NEWS_SENTIMENT + tickers + limit + apikey :contentReference[oaicite:3]{index=3}
  const url = new URL("https://www.alphavantage.co/query");
  url.searchParams.set("function", "NEWS_SENTIMENT");
  url.searchParams.set("tickers", ticker);
  url.searchParams.set("limit", String(limit));
  url.searchParams.set("sort", "LATEST");
  url.searchParams.set("apikey", key);

  try {
    const r = await fetch(url.toString(), {
      // reduce caching so the UI stays “live-ish”
      cache: "no-store",
    });

    if (!r.ok) {
      return NextResponse.json(
        { error: `Alpha Vantage HTTP ${r.status}` },
        { status: 502 },
      );
    }

    const data = (await r.json()) as AlphaVantageNewsSentimentResponse;

    // Common Alpha Vantage throttling / info fields
    if (data["Error Message"] || data.Note || data.Information) {
      return NextResponse.json(
        {
          error:
            data["Error Message"] ??
            data.Note ??
            data.Information ??
            "Upstream error",
          ticker,
        },
        { status: 502 },
      );
    }

    const feed = data.feed ?? [];

    // For each article: prefer ticker-specific score when present; fallback to overall score.
    const scored = feed
      .map((item) => {
        const tickerEntry = item.ticker_sentiment?.find(
          (t) => (t.ticker ?? "").toUpperCase() === ticker,
        );

        const score =
          toNumber(tickerEntry?.ticker_sentiment_score) ??
          toNumber(item.overall_sentiment_score);

        return {
          title: item.title ?? "",
          url: item.url ?? "",
          time_published: item.time_published ?? "",
          source: item.source ?? "",
          summary: item.summary ?? "",
          score,
          label:
            (tickerEntry?.ticker_sentiment_label as string | undefined) ??
            (item.overall_sentiment_label as string | undefined) ??
            (score != null ? labelFromScore(score) : "Neutral"),
        };
      })
      .filter((x) => x.title && x.url);

    const validScores = scored
      .map((x) => x.score)
      .filter((x): x is number => x != null);

    const avgScore =
      validScores.length > 0
        ? validScores.reduce((a, b) => a + b, 0) / validScores.length
        : 0;

    const overall = {
      ticker,
      avgScore,
      label: labelFromScore(avgScore),
      articlesUsed: validScores.length,
      articlesReturned: scored.length,
    };

    return NextResponse.json({
      overall,
      articles: scored.slice(0, 20), // keep UI small
    });
  } catch (e) {
    return NextResponse.json(
      {
        error: "Server fetch failed",
        detail: e instanceof Error ? e.message : String(e),
      },
      { status: 502 },
    );
  }
}

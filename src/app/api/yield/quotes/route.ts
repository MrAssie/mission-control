import { NextRequest, NextResponse } from "next/server";

interface YahooQuote {
  ticker: string;
  price: number;
  previousClose: number;
  currency: string;
  change: number;
  changePct: number;
  marketState: string;
  name: string;
}

async function fetchQuote(yahooTicker: string): Promise<YahooQuote | { ticker: string; error: string }> {
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooTicker)}?interval=1d&range=2d&includePrePost=false`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0",
      },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      return { ticker: yahooTicker, error: `HTTP ${res.status}` };
    }

    const data = await res.json();
    const result = data?.chart?.result?.[0];
    if (!result) {
      return { ticker: yahooTicker, error: "No data" };
    }

    const meta = result.meta;
    const price = meta.regularMarketPrice;
    const previousClose = meta.chartPreviousClose ?? meta.previousClose ?? price;
    const change = price - previousClose;
    const changePct = previousClose > 0 ? (change / previousClose) * 100 : 0;

    return {
      ticker: yahooTicker,
      price,
      previousClose,
      currency: meta.currency,
      change,
      changePct,
      marketState: meta.marketState ?? "CLOSED",
      name: meta.shortName ?? meta.longName ?? yahooTicker,
    };
  } catch {
    return { ticker: yahooTicker, error: "Fetch failed" };
  }
}

export async function GET(req: NextRequest) {
  const tickers = req.nextUrl.searchParams.get("tickers");

  if (!tickers) {
    return NextResponse.json({ error: "Missing tickers parameter" }, { status: 400 });
  }

  const tickerList = tickers.split(",").map((t) => t.trim()).filter(Boolean);

  if (tickerList.length === 0) {
    return NextResponse.json({ quotes: [] });
  }

  // Fetch all quotes in parallel (max 20 to be safe)
  const quotes = await Promise.all(tickerList.slice(0, 20).map(fetchQuote));

  return NextResponse.json({
    quotes,
    fetchedAt: new Date().toISOString(),
  });
}

import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const supportedCode = /^[A-Z]{3}$/;

type RatePayload = {
  rates?: Record<string, number>;
  date?: string;
};

async function fetchFrankfurter(currencies: string[]) {
  const url = new URL("https://api.frankfurter.dev/v1/latest");
  url.searchParams.set("base", "INR");
  url.searchParams.set("symbols", currencies.join(","));

  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Frankfurter returned HTTP ${response.status}.`);
  }

  const data = await response.json() as RatePayload;
  const rates: Record<string, number> = { INR: 1 };
  for (const currency of currencies) {
    const inrToCurrency = data.rates?.[currency];
    if (typeof inrToCurrency === "number" && inrToCurrency > 0) {
      rates[currency] = 1 / inrToCurrency;
    }
  }
  return { rates, date: data.date || null };
}

async function fetchFallback(currencies: string[]) {
  // ExchangeRate-API returns the number of foreign-currency units per 1 INR.
  const response = await fetch("https://open.er-api.com/v6/latest/INR", {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Fallback exchange-rate provider returned HTTP ${response.status}.`);
  }

  const data = await response.json() as {
    result?: string;
    time_last_update_utc?: string;
    rates?: Record<string, number>;
  };
  if (data.result !== "success" || !data.rates) {
    throw new Error("Fallback exchange-rate provider returned invalid data.");
  }

  const rates: Record<string, number> = { INR: 1 };
  for (const currency of currencies) {
    const inrToCurrency = data.rates[currency];
    if (typeof inrToCurrency === "number" && inrToCurrency > 0) {
      rates[currency] = 1 / inrToCurrency;
    }
  }
  return { rates, date: data.time_last_update_utc || null };
}

export async function GET(request: NextRequest) {
  const requested = (request.nextUrl.searchParams.get("currencies") || "")
    .split(",")
    .map((code) => code.trim().toUpperCase())
    .filter((code) => supportedCode.test(code) && code !== "INR");
  const currencies = [...new Set(requested)];

  if (!currencies.length) {
    return NextResponse.json({ base: "INR", rates: {}, date: null });
  }

  let lastError: unknown;
  for (const provider of [fetchFrankfurter, fetchFallback]) {
    try {
      const result = await provider(currencies);
      const unavailable = currencies.filter(
        (currency) => typeof result.rates[currency] !== "number",
      );
      return NextResponse.json(
        { base: "INR", ...result, unavailable },
        { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } },
      );
    } catch (error) {
      lastError = error;
      console.error("Exchange-rate provider failed:", error);
    }
  }

  return NextResponse.json(
    {
      error: lastError instanceof Error
        ? `Exchange rates are temporarily unavailable: ${lastError.message}`
        : "Exchange rates are temporarily unavailable.",
    },
    { status: 502 },
  );
}

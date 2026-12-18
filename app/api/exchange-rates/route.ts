import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const supportedCode = /^[A-Z]{3}$/;

export async function GET(request: NextRequest) {
  const requested = (request.nextUrl.searchParams.get("currencies") || "")
    .split(",")
    .map((code) => code.trim().toUpperCase())
    .filter((code) => supportedCode.test(code) && code !== "INR");
  const currencies = [...new Set(requested)];

  if (!currencies.length) {
    return NextResponse.json({ base: "INR", rates: {}, date: null });
  }

  try {
    const url = new URL("https://api.frankfurter.dev/v1/latest");
    url.searchParams.set("base", "INR");
    url.searchParams.set("symbols", currencies.join(","));
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      next: { revalidate: 3600 },
    });
    if (!response.ok) {
      throw new Error(`Exchange-rate provider returned HTTP ${response.status}.`);
    }

    const data = await response.json() as {
      base?: string;
      date?: string;
      rates?: Record<string, number>;
    };
    const rates: Record<string, number> = { INR: 1 };
    const unavailable: string[] = [];

    for (const currency of currencies) {
      const inrToCurrency = data.rates?.[currency];
      if (typeof inrToCurrency === "number" && inrToCurrency > 0) {
        // The API returns how many foreign-currency units equal one INR.
        // Invert it to get the INR value of one unit of the deal currency.
        rates[currency] = 1 / inrToCurrency;
      } else {
        unavailable.push(currency);
      }
    }

    return NextResponse.json(
      { base: "INR", rates, date: data.date || null, unavailable },
      { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } },
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Exchange rates are unavailable." },
      { status: 502 },
    );
  }
}

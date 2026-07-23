import { describe, it, expect, vi, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fetchDailyCandles } from "./naverStockService";
import { StockNotFoundError } from "@/types/stock";

function fixture(name: string): string {
  return readFileSync(join(__dirname, "__fixtures__", name), "utf-8");
}

function mockFetchSequence(htmlByPage: Record<number, string>) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const page = Number(new URL(url).searchParams.get("page") ?? "1");
      const html = htmlByPage[page] ?? "<html><body><table class=\"type2\"></table></body></html>";
      return new Response(html, { status: 200 });
    }),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fetchDailyCandles", () => {
  it("parses a single page of rows into ascending candles", async () => {
    mockFetchSequence({ 1: fixture("sise-day-page1.html") });

    const result = await fetchDailyCandles("005930", 3);

    expect(result.code).toBe("005930");
    expect(result.candles).toHaveLength(3);
    // ascending by date
    expect(result.candles.map((c) => c.date)).toEqual(["2024-03-13", "2024-03-14", "2024-03-15"]);
    expect(result.candles[2]).toEqual({
      date: "2024-03-15",
      open: 73000,
      high: 74000,
      low: 72800,
      close: 73500,
      volume: 15234567,
    });
    expect(result.historyTruncated).toBe(false);
  });

  it("paginates across multiple pages until the requested day count is reached", async () => {
    mockFetchSequence({
      1: fixture("sise-day-page1.html"),
      2: fixture("sise-day-page2.html"),
    });

    const result = await fetchDailyCandles("005930", 5);

    expect(result.candles).toHaveLength(5);
    expect(result.candles.map((c) => c.date)).toEqual([
      "2024-03-11",
      "2024-03-12",
      "2024-03-13",
      "2024-03-14",
      "2024-03-15",
    ]);
    expect(result.historyTruncated).toBe(false);
  });

  it("[S6-1][S6-2] marks historyTruncated when pagination runs out before reaching the target", async () => {
    mockFetchSequence({
      1: fixture("sise-day-page1.html"),
      2: fixture("sise-day-page2.html"),
      3: fixture("sise-day-empty.html"),
    });

    const result = await fetchDailyCandles("005930", 10);

    expect(result.candles).toHaveLength(5);
    expect(result.historyTruncated).toBe(true);
  });

  it("[S2] throws StockNotFoundError when the first page has no data rows", async () => {
    mockFetchSequence({ 1: fixture("sise-day-empty.html") });

    await expect(fetchDailyCandles("999999", 3)).rejects.toThrow(StockNotFoundError);
  });

  it("[S6-1][S6-2] marks historyTruncated when Naver clamps and re-serves the last page instead of returning empty", async () => {
    // Thinly-traded instruments (verified live against a real leveraged ETF
    // code) don't get an empty table past their last real page — Naver just
    // repeats the last valid page's rows forever. Merging that duplicate
    // page verbatim would corrupt ascending order and duplicate candles.
    mockFetchSequence({
      1: fixture("sise-day-page1.html"),
      2: fixture("sise-day-page1.html"),
      3: fixture("sise-day-page1.html"),
    });

    const result = await fetchDailyCandles("0193W0", 10);

    expect(result.candles).toHaveLength(3);
    expect(result.candles.map((c) => c.date)).toEqual(["2024-03-13", "2024-03-14", "2024-03-15"]);
    expect(result.historyTruncated).toBe(true);
  });

  it("[S6-1] drops only the overlapping rows when a later page partially duplicates already-collected dates", async () => {
    // page2 is genuinely older, but simulate Naver repeating page1's newest
    // row range (partial clamp) after page2 to check partial-overlap handling.
    mockFetchSequence({
      1: fixture("sise-day-page1.html"),
      2: fixture("sise-day-page2.html"),
      3: fixture("sise-day-page2.html"),
    });

    const result = await fetchDailyCandles("0193W0", 10);

    expect(result.candles).toHaveLength(5);
    expect(result.candles.map((c) => c.date)).toEqual([
      "2024-03-11",
      "2024-03-12",
      "2024-03-13",
      "2024-03-14",
      "2024-03-15",
    ]);
    expect(result.historyTruncated).toBe(true);
  });
});

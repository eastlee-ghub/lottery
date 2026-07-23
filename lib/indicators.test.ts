import { describe, it, expect } from "vitest";
import { calculateSMA } from "./indicators";
import type { Candle } from "@/types/stock";

function makeCandles(count: number): Candle[] {
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(Date.UTC(2020, 0, 1));
    date.setUTCDate(date.getUTCDate() + i);
    return {
      date: date.toISOString().slice(0, 10),
      open: 100 + i,
      high: 100 + i,
      low: 100 + i,
      close: 100 + i, // close == index+100, so SMA is easy to verify by hand
      volume: 1000,
    };
  });
}

describe("calculateSMA", () => {
  it("is null before enough data points exist", () => {
    const candles = makeCandles(5);
    const sma = calculateSMA(candles, 3);
    expect(sma[0]).toBeNull();
    expect(sma[1]).toBeNull();
  });

  it("averages the trailing window once enough points exist", () => {
    const candles = makeCandles(5);
    const sma = calculateSMA(candles, 3);
    // closes: 100,101,102,103,104 -> sma(3) at index 2 = avg(100,101,102) = 101
    expect(sma[2]).toBe(101);
    expect(sma[3]).toBe(102);
    expect(sma[4]).toBe(103);
  });

  it("[S1-5] stays non-null across the full 65-day display window when period=200 over a 265-day dataset", () => {
    const candles = makeCandles(265);
    const sma = calculateSMA(candles, 200);

    const displayStart = candles.length - 65; // index 200, one day of slack past the period-200 boundary (index 199)
    for (let i = displayStart; i < candles.length; i++) {
      expect(sma[i]).not.toBeNull();
    }
    // the true boundary: fewer than 200 prior points (index 198) is still null
    expect(sma[198]).toBeNull();
    expect(sma[199]).not.toBeNull();
  });
});

import { describe, it, expect } from "vitest";
import { calculateSMA, calculateRSI } from "./indicators";
import type { Candle } from "@/types/stock";

function makeCandles(count: number): Candle[] {
  return makeCandlesFromCloses(Array.from({ length: count }, (_, i) => 100 + i));
}

function makeCandlesFromCloses(closes: number[]): Candle[] {
  return closes.map((close, i) => {
    const date = new Date(Date.UTC(2020, 0, 1));
    date.setUTCDate(date.getUTCDate() + i);
    return {
      date: date.toISOString().slice(0, 10),
      open: close,
      high: close,
      low: close,
      close,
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

describe("calculateRSI", () => {
  it("is null until `period` price changes are available", () => {
    const candles = makeCandles(10);
    const rsi = calculateRSI(candles, 5);
    expect(rsi[4]).toBeNull();
    expect(rsi[5]).not.toBeNull();
  });

  it("is 100 when every change over the period is a gain", () => {
    const candles = makeCandles(10); // strictly increasing closes
    const rsi = calculateRSI(candles, 5);
    expect(rsi[5]).toBe(100);
  });

  it("is 0 when every change over the period is a loss", () => {
    const candles = makeCandlesFromCloses([110, 109, 108, 107, 106, 105]);
    const rsi = calculateRSI(candles, 5);
    expect(rsi[5]).toBe(0);
  });

  it("is 50 when gains and losses over the period are equal", () => {
    // deltas over period=4: +1, -1, +1, -1 -> avgGain == avgLoss
    const candles = makeCandlesFromCloses([100, 101, 100, 101, 100]);
    const rsi = calculateRSI(candles, 4);
    expect(rsi[4]).toBe(50);
  });

  it("[S1-5] stays non-null across the full 65-day display window when period=200 over a 265-day dataset", () => {
    // alternate the delta sign so both avgGain and avgLoss stay nonzero
    const closes = Array.from({ length: 265 }, (_, i) => 100 + (i % 2 === 0 ? i * 0.1 : -i * 0.05));
    const candles = makeCandlesFromCloses(closes);
    const rsi = calculateRSI(candles, 200);

    const displayStart = candles.length - 65; // index 200 — the exact boundary for period=200
    for (let i = displayStart; i < candles.length; i++) {
      expect(rsi[i]).not.toBeNull();
    }
    expect(rsi[199]).toBeNull();
  });
});

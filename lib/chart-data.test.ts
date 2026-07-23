import { describe, it, expect } from "vitest";
import { displaySlice, toLineData, DISPLAY_TRADING_DAYS } from "./chart-data";
import type { Candle } from "@/types/stock";

function makeCandles(count: number): Candle[] {
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(Date.UTC(2020, 0, 1));
    date.setUTCDate(date.getUTCDate() + i);
    return {
      date: date.toISOString().slice(0, 10),
      open: i,
      high: i,
      low: i,
      close: i,
      volume: i,
    };
  });
}

describe("displaySlice", () => {
  it("returns the trailing DISPLAY_TRADING_DAYS candles with a matching offset", () => {
    const candles = makeCandles(265);
    const { slice, offset } = displaySlice(candles);

    expect(offset).toBe(265 - DISPLAY_TRADING_DAYS);
    expect(slice).toHaveLength(DISPLAY_TRADING_DAYS);
    expect(slice[0]).toEqual(candles[offset]);
    expect(slice[slice.length - 1]).toEqual(candles[candles.length - 1]);
  });

  it("clamps the offset to 0 when there are fewer candles than the display window", () => {
    const candles = makeCandles(20);
    const { slice, offset } = displaySlice(candles);

    expect(offset).toBe(0);
    expect(slice).toEqual(candles);
  });
});

describe("toLineData", () => {
  it("aligns each slice candle with its value at `offset + i` in the full values array", () => {
    const candles = makeCandles(10);
    const offset = 5;
    const slice = candles.slice(offset);
    const values = candles.map((c) => c.close * 10); // full-length values array, indexable by absolute position

    const lineData = toLineData(slice, values, offset);

    expect(lineData).toEqual(slice.map((c) => ({ time: c.date, value: c.close * 10 })));
  });

  it("drops points whose value is null (indicator not yet defined)", () => {
    const candles = makeCandles(5);
    const values: (number | null)[] = [null, null, 2, 3, 4];

    const lineData = toLineData(candles, values, 0);

    expect(lineData).toEqual([
      { time: candles[2].date, value: 2 },
      { time: candles[3].date, value: 3 },
      { time: candles[4].date, value: 4 },
    ]);
  });
});

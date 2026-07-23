import type { Candle } from "@/types/stock";

export const DISPLAY_TRADING_DAYS = 65;

export function displaySlice(candles: Candle[]): { slice: Candle[]; offset: number } {
  const offset = Math.max(0, candles.length - DISPLAY_TRADING_DAYS);
  return { slice: candles.slice(offset), offset };
}

export function toLineData(slice: Candle[], values: (number | null)[], offset: number) {
  return slice
    .map((c, i) => ({ time: c.date, value: values[offset + i] }))
    .filter((point): point is { time: string; value: number } => point.value !== null);
}

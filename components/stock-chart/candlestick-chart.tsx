"use client";

import { useEffect, useRef } from "react";
import { createChart, CandlestickSeries, LineSeries } from "lightweight-charts";
import type { Candle } from "@/types/stock";
import { calculateSMA } from "@/lib/indicators";

export const DISPLAY_TRADING_DAYS = 65;

interface CandlestickChartProps {
  candles: Candle[];
  shortMaPeriod: number;
  longMaPeriod: number;
}

function toLineData(candles: Candle[], values: (number | null)[], offset: number) {
  return candles
    .map((c, i) => ({ time: c.date, value: values[offset + i] }))
    .filter((point): point is { time: string; value: number } => point.value !== null);
}

export function CandlestickChart({ candles, shortMaPeriod, longMaPeriod }: CandlestickChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const chart = createChart(container, {
      width: container.clientWidth,
      height: 400,
      layout: { attributionLogo: false },
    });

    const displayStart = Math.max(0, candles.length - DISPLAY_TRADING_DAYS);
    const displaySlice = candles.slice(displayStart);

    const candleSeries = chart.addSeries(CandlestickSeries);
    candleSeries.setData(
      displaySlice.map((c) => ({
        time: c.date,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      })),
    );

    const shortMa = calculateSMA(candles, shortMaPeriod);
    const shortMaSeries = chart.addSeries(LineSeries, { color: "#f59e0b", lineWidth: 1 });
    shortMaSeries.setData(toLineData(displaySlice, shortMa, displayStart));

    const longMa = calculateSMA(candles, longMaPeriod);
    const longMaSeries = chart.addSeries(LineSeries, { color: "#3b82f6", lineWidth: 1 });
    longMaSeries.setData(toLineData(displaySlice, longMa, displayStart));

    chart.timeScale().fitContent();

    const handleResize = () => chart.applyOptions({ width: container.clientWidth });
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      chart.remove();
    };
  }, [candles, shortMaPeriod, longMaPeriod]);

  return <div ref={containerRef} data-testid="candlestick-chart" className="w-full" />;
}

"use client";

import { useEffect, useRef } from "react";
import { createChart, CandlestickSeries } from "lightweight-charts";
import type { Candle } from "@/types/stock";

export const DISPLAY_TRADING_DAYS = 65;

interface CandlestickChartProps {
  candles: Candle[];
}

export function CandlestickChart({ candles }: CandlestickChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const chart = createChart(container, {
      width: container.clientWidth,
      height: 400,
      layout: { attributionLogo: false },
    });

    const candleSeries = chart.addSeries(CandlestickSeries);
    const displaySlice = candles.slice(-DISPLAY_TRADING_DAYS);
    candleSeries.setData(
      displaySlice.map((c) => ({
        time: c.date,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      })),
    );
    chart.timeScale().fitContent();

    const handleResize = () => chart.applyOptions({ width: container.clientWidth });
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      chart.remove();
    };
  }, [candles]);

  return <div ref={containerRef} data-testid="candlestick-chart" className="w-full" />;
}

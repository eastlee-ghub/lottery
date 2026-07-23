"use client";

import { useEffect, useRef } from "react";
import { createChart, CandlestickSeries, LineSeries, HistogramSeries } from "lightweight-charts";
import type { Candle } from "@/types/stock";
import { calculateSMA } from "@/lib/indicators";
import { displaySlice, toLineData } from "./chart-data";

interface CandlestickChartProps {
  candles: Candle[];
  shortMaPeriod: number;
  longMaPeriod: number;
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

    const { slice, offset } = displaySlice(candles);

    const candleSeries = chart.addSeries(CandlestickSeries);
    candleSeries.setData(
      slice.map((c) => ({
        time: c.date,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      })),
    );

    const shortMa = calculateSMA(candles, shortMaPeriod);
    const shortMaSeries = chart.addSeries(LineSeries, { color: "#f59e0b", lineWidth: 1 });
    shortMaSeries.setData(toLineData(slice, shortMa, offset));

    const longMa = calculateSMA(candles, longMaPeriod);
    const longMaSeries = chart.addSeries(LineSeries, { color: "#3b82f6", lineWidth: 1 });
    longMaSeries.setData(toLineData(slice, longMa, offset));

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: "volume" },
      priceScaleId: "volume",
    });
    chart.priceScale("volume").applyOptions({ scaleMargins: { top: 0.85, bottom: 0 } });
    volumeSeries.setData(
      slice.map((c) => ({
        time: c.date,
        value: c.volume,
        color: c.close >= c.open ? "#26a69a" : "#ef5350",
      })),
    );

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

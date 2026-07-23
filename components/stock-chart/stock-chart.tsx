"use client";

import { useEffect, useRef } from "react";
import { createChart, CandlestickSeries, LineSeries, HistogramSeries } from "lightweight-charts";
import type { Candle } from "@/types/stock";
import { calculateSMA, calculateRSI } from "@/lib/indicators";
import { displaySlice, toLineData } from "@/lib/chart-data";

const PRICE_PANE = 0;
const RSI_PANE = 1;
const RSI_PANE_HEIGHT = 150;

interface StockChartProps {
  candles: Candle[];
  shortMaPeriod: number;
  longMaPeriod: number;
  rsiPeriod: number;
}

// Renders price, moving averages, volume, and RSI as panes of a single chart
// (rather than separate chart instances) so they share one synced time scale.
export function StockChart({ candles, shortMaPeriod, longMaPeriod, rsiPeriod }: StockChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const chart = createChart(container, {
      width: container.clientWidth,
      height: 550,
      layout: { attributionLogo: false },
    });

    const { slice, offset } = displaySlice(candles);

    const candleSeries = chart.addSeries(CandlestickSeries, {}, PRICE_PANE);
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
    const shortMaSeries = chart.addSeries(LineSeries, { color: "#f59e0b", lineWidth: 1 }, PRICE_PANE);
    shortMaSeries.setData(toLineData(slice, shortMa, offset));

    const longMa = calculateSMA(candles, longMaPeriod);
    const longMaSeries = chart.addSeries(LineSeries, { color: "#3b82f6", lineWidth: 1 }, PRICE_PANE);
    longMaSeries.setData(toLineData(slice, longMa, offset));

    const volumeSeries = chart.addSeries(
      HistogramSeries,
      { priceFormat: { type: "volume" }, priceScaleId: "volume" },
      PRICE_PANE,
    );
    chart.priceScale("volume").applyOptions({ scaleMargins: { top: 0.85, bottom: 0 } });
    volumeSeries.setData(
      slice.map((c) => ({
        time: c.date,
        value: c.volume,
        color: c.close >= c.open ? "#26a69a" : "#ef5350",
      })),
    );

    const rsi = calculateRSI(candles, rsiPeriod);
    const rsiSeries = chart.addSeries(LineSeries, { color: "#8b5cf6", lineWidth: 1 }, RSI_PANE);
    rsiSeries.setData(toLineData(slice, rsi, offset));
    chart.panes()[RSI_PANE]?.setHeight(RSI_PANE_HEIGHT);

    chart.timeScale().fitContent();

    const handleResize = () => chart.applyOptions({ width: container.clientWidth });
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      chart.remove();
    };
  }, [candles, shortMaPeriod, longMaPeriod, rsiPeriod]);

  return <div ref={containerRef} data-testid="stock-chart" className="w-full" />;
}

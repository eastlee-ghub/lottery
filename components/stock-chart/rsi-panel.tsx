"use client";

import { useEffect, useRef } from "react";
import { createChart, LineSeries } from "lightweight-charts";
import type { Candle } from "@/types/stock";
import { calculateRSI } from "@/lib/indicators";
import { displaySlice, toLineData } from "./chart-data";

interface RsiPanelProps {
  candles: Candle[];
  period: number;
}

export function RsiPanel({ candles, period }: RsiPanelProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const chart = createChart(container, {
      width: container.clientWidth,
      height: 150,
      layout: { attributionLogo: false },
    });

    const { slice, offset } = displaySlice(candles);

    const rsi = calculateRSI(candles, period);
    const rsiSeries = chart.addSeries(LineSeries, { color: "#8b5cf6", lineWidth: 1 });
    rsiSeries.setData(toLineData(slice, rsi, offset));

    chart.timeScale().fitContent();

    const handleResize = () => chart.applyOptions({ width: container.clientWidth });
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      chart.remove();
    };
  }, [candles, period]);

  return <div ref={containerRef} data-testid="rsi-panel" className="w-full" />;
}

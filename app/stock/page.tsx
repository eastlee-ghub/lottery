"use client";

import { useState } from "react";
import { useStockQuery } from "@/hooks/useStockQuery";
import { StockCodeForm } from "@/components/stock-chart/stock-code-form";
import { CandlestickChart } from "@/components/stock-chart/candlestick-chart";
import { RsiPanel } from "@/components/stock-chart/rsi-panel";
import { IndicatorControls } from "@/components/stock-chart/indicator-controls";
import { Button } from "@/components/ui/button";

const DEFAULT_SHORT_MA_PERIOD = 20;
const DEFAULT_LONG_MA_PERIOD = 60;
const DEFAULT_RSI_PERIOD = 14;

export default function StockPage() {
  const { status, data, error, errorKind, query, retry } = useStockQuery();
  const [shortMaPeriod, setShortMaPeriod] = useState(DEFAULT_SHORT_MA_PERIOD);
  const [longMaPeriod, setLongMaPeriod] = useState(DEFAULT_LONG_MA_PERIOD);
  const [rsiPeriod, setRsiPeriod] = useState(DEFAULT_RSI_PERIOD);

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4 p-6">
      <div
        role="note"
        data-testid="unofficial-source-notice"
        className="rounded-lg border border-border bg-muted px-3 py-2 text-sm text-muted-foreground"
      >
        비공식 출처, 지연/오류 가능
      </div>

      <StockCodeForm onSubmit={query} isLoading={status === "loading"} />

      {status === "loading" && <p data-testid="loading-indicator">불러오는 중</p>}

      {status === "error" && (
        <div className="flex items-center gap-2">
          <p className="text-destructive" data-testid="error-message">
            {error}
          </p>
          {errorKind === "fetch_failed" && (
            <Button variant="outline" onClick={retry}>
              다시 시도
            </Button>
          )}
        </div>
      )}

      {status === "success" && data && (
        <>
          {data.historyTruncated && (
            <p data-testid="history-truncated-notice" className="text-sm text-muted-foreground">
              상장 이후 데이터만 있습니다
            </p>
          )}
          <IndicatorControls
            shortMaPeriod={shortMaPeriod}
            onShortMaPeriodChange={setShortMaPeriod}
            longMaPeriod={longMaPeriod}
            onLongMaPeriodChange={setLongMaPeriod}
            rsiPeriod={rsiPeriod}
            onRsiPeriodChange={setRsiPeriod}
          />
          <CandlestickChart candles={data.candles} shortMaPeriod={shortMaPeriod} longMaPeriod={longMaPeriod} />
          <RsiPanel candles={data.candles} period={rsiPeriod} />
        </>
      )}
    </div>
  );
}

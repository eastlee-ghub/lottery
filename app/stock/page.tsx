"use client";

import { useStockQuery } from "@/hooks/useStockQuery";
import { StockCodeForm } from "@/components/stock-chart/stock-code-form";
import { CandlestickChart } from "@/components/stock-chart/candlestick-chart";
import { Button } from "@/components/ui/button";

export default function StockPage() {
  const { status, data, error, errorKind, query, retry } = useStockQuery();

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

      {status === "success" && data && <CandlestickChart candles={data.candles} />}
    </div>
  );
}

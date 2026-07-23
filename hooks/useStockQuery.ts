"use client";

import { useCallback, useState } from "react";
import type { StockQueryResult } from "@/types/stock";

type Status = "idle" | "loading" | "success" | "error";
type ErrorKind = "not_found" | "fetch_failed" | null;

interface StockQueryState {
  status: Status;
  data: StockQueryResult | null;
  error: string | null;
  errorKind: ErrorKind;
}

const DEFAULT_ERROR = "시세를 불러오지 못했습니다";

export function useStockQuery() {
  const [state, setState] = useState<StockQueryState>({
    status: "idle",
    data: null,
    error: null,
    errorKind: null,
  });
  const [lastCode, setLastCode] = useState<string | null>(null);

  const query = useCallback(async (code: string) => {
    setLastCode(code);
    setState({ status: "loading", data: null, error: null, errorKind: null });

    try {
      const response = await fetch(`/api/stock/${encodeURIComponent(code)}`);
      const body = await response.json();

      if (!response.ok) {
        setState({
          status: "error",
          data: null,
          error: body?.error ?? DEFAULT_ERROR,
          errorKind: response.status === 404 ? "not_found" : "fetch_failed",
        });
        return;
      }

      setState({ status: "success", data: body, error: null, errorKind: null });
    } catch {
      setState({ status: "error", data: null, error: DEFAULT_ERROR, errorKind: "fetch_failed" });
    }
  }, []);

  const retry = useCallback(() => {
    if (lastCode) void query(lastCode);
  }, [lastCode, query]);

  return { ...state, query, retry };
}

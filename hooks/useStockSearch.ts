"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { StockSearchResult } from "@/types/stock";

const DEBOUNCE_MS = 250;

export function useStockSearch() {
  const [results, setResults] = useState<StockSearchResult[]>([]);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const search = useCallback((query: string) => {
    if (timerRef.current) clearTimeout(timerRef.current);

    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      return;
    }

    timerRef.current = setTimeout(async () => {
      try {
        const response = await fetch(`/api/stock-search?q=${encodeURIComponent(trimmed)}`);
        const body = await response.json();
        setResults(body.items ?? []);
      } catch {
        setResults([]);
      }
    }, DEBOUNCE_MS);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return { results, search };
}

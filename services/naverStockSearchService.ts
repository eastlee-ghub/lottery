import type { StockSearchResult } from "@/types/stock";
import { NAVER_REQUEST_HEADERS } from "./naverStockService";

const AUTOCOMPLETE_URL = "https://ac.stock.naver.com/ac";

interface NaverAutocompleteItem {
  code: string;
  name: string;
}

interface NaverAutocompleteResponse {
  items?: NaverAutocompleteItem[];
}

export async function searchStocksByQuery(query: string): Promise<StockSearchResult[]> {
  const response = await fetch(`${AUTOCOMPLETE_URL}?q=${encodeURIComponent(query)}&target=stock`, {
    headers: NAVER_REQUEST_HEADERS,
  });
  if (!response.ok) return [];

  const body = (await response.json()) as NaverAutocompleteResponse;
  return (body.items ?? []).map(({ code, name }) => ({ code, name }));
}

export interface Candle {
  date: string; // YYYY-MM-DD
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface StockQueryResult {
  code: string;
  candles: Candle[]; // ascending by date
  historyTruncated: boolean; // true when fewer trading days exist than requested (e.g. recently listed stock)
}

export interface StockSearchResult {
  code: string;
  name: string;
}

export class StockNotFoundError extends Error {
  constructor(public readonly code: string) {
    super(`Stock not found: ${code}`);
    this.name = "StockNotFoundError";
  }
}

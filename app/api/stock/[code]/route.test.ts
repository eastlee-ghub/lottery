import { describe, it, expect, vi, afterEach } from "vitest";
import { StockNotFoundError } from "@/types/stock";

vi.mock("@/services/naverStockService", () => ({
  fetchDailyCandles: vi.fn(),
}));

import { fetchDailyCandles } from "@/services/naverStockService";
import { GET } from "./route";

function paramsFor(code: string) {
  return { params: Promise.resolve({ code }) };
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/stock/[code]", () => {
  it("[S1-1] returns 200 with the candle data on success", async () => {
    const result = {
      code: "005930",
      candles: [{ date: "2024-03-15", open: 73000, high: 74000, low: 72800, close: 73500, volume: 15234567 }],
      historyTruncated: false,
    };
    vi.mocked(fetchDailyCandles).mockResolvedValue(result);

    const response = await GET(new Request("http://localhost/api/stock/005930"), paramsFor("005930"));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(result);
  });

  it("[S2] returns 404 when the stock code is not found", async () => {
    vi.mocked(fetchDailyCandles).mockRejectedValue(new StockNotFoundError("999999"));

    const response = await GET(new Request("http://localhost/api/stock/999999"), paramsFor("999999"));

    expect(response.status).toBe(404);
    const body = await response.json();
    expect(body.error).toBe("종목을 찾을 수 없습니다");
  });

  it("[S5-1] returns 500 with an error message when the upstream fetch fails", async () => {
    vi.mocked(fetchDailyCandles).mockRejectedValue(new Error("network down"));

    const response = await GET(new Request("http://localhost/api/stock/005930"), paramsFor("005930"));

    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body.error).toBe("시세를 불러오지 못했습니다");
  });
});

import { describe, it, expect, vi, afterEach } from "vitest";

vi.mock("@/services/naverStockSearchService", () => ({
  searchStocksByQuery: vi.fn(),
}));

import { searchStocksByQuery } from "@/services/naverStockSearchService";
import { GET } from "./route";

afterEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/stock-search", () => {
  it("returns the search results for a non-empty query", async () => {
    vi.mocked(searchStocksByQuery).mockResolvedValue([{ code: "005930", name: "삼성전자" }]);

    const response = await GET(new Request("http://localhost/api/stock-search?q=삼성전자"));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ items: [{ code: "005930", name: "삼성전자" }] });
  });

  it("returns an empty item list without calling the service for a blank query", async () => {
    const response = await GET(new Request("http://localhost/api/stock-search?q=  "));

    expect(await response.json()).toEqual({ items: [] });
    expect(searchStocksByQuery).not.toHaveBeenCalled();
  });

  it("returns an empty item list when the service throws", async () => {
    vi.mocked(searchStocksByQuery).mockRejectedValue(new Error("network down"));

    const response = await GET(new Request("http://localhost/api/stock-search?q=삼성전자"));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ items: [] });
  });
});

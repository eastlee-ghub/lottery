import { describe, it, expect, vi, afterEach } from "vitest";
import { searchStocksByQuery } from "./naverStockSearchService";

afterEach(() => {
  vi.unstubAllGlobals();
});

function mockJsonResponse(body: unknown, ok = true) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(body), { status: ok ? 200 : 500 })),
  );
}

describe("searchStocksByQuery", () => {
  it("maps Naver autocomplete items to {code, name} pairs", async () => {
    mockJsonResponse({
      query: "삼성전자",
      items: [
        { code: "005930", name: "삼성전자", typeCode: "KOSPI" },
        { code: "005935", name: "삼성전자우", typeCode: "KOSPI" },
      ],
    });

    const results = await searchStocksByQuery("삼성전자");

    expect(results).toEqual([
      { code: "005930", name: "삼성전자" },
      { code: "005935", name: "삼성전자우" },
    ]);
  });

  it("returns an empty array when the response has no items", async () => {
    mockJsonResponse({ query: "존재하지않는종목명123", items: [] });

    const results = await searchStocksByQuery("존재하지않는종목명123");

    expect(results).toEqual([]);
  });

  it("returns an empty array when the upstream request fails", async () => {
    mockJsonResponse({}, false);

    const results = await searchStocksByQuery("삼성전자");

    expect(results).toEqual([]);
  });
});

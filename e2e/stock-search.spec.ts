import { expect, test } from "@playwright/test";

const CHART_RESULT = {
  code: "005930",
  candles: Array.from({ length: 70 }, (_, i) => {
    const base = new Date(Date.UTC(2024, 0, 1));
    base.setUTCDate(base.getUTCDate() + i);
    return {
      date: base.toISOString().slice(0, 10),
      open: 70000 + i * 10,
      high: 70500 + i * 10,
      low: 69500 + i * 10,
      close: 70200 + i * 10,
      volume: 1_000_000 + i * 1000,
    };
  }),
  historyTruncated: false,
};

test("shows name suggestions while typing and searches by the selected code on click", async ({ page }) => {
  await page.route("**/api/stock-search**", (route) =>
    route.fulfill({
      json: {
        items: [
          { code: "005930", name: "삼성전자" },
          { code: "005935", name: "삼성전자우" },
        ],
      },
    }),
  );
  await page.route("**/api/stock/005930", (route) => route.fulfill({ json: CHART_RESULT }));

  await page.goto("/stock");
  await page.getByLabel("종목코드").fill("삼성전자");

  const suggestion = page.getByRole("button", { name: "삼성전자 (005930)" });
  await expect(suggestion).toBeVisible();
  await expect(page.getByRole("button", { name: "삼성전자우 (005935)" })).toBeVisible();

  await suggestion.click();

  await expect(page.getByLabel("종목코드")).toHaveValue("005930");
  await expect(page.getByTestId("stock-chart").locator("canvas").first()).toBeVisible();
});

test("shows a no-match message when the search returns no results", async ({ page }) => {
  await page.route("**/api/stock-search**", (route) => route.fulfill({ json: { items: [] } }));

  await page.goto("/stock");
  await page.getByLabel("종목코드").fill("존재하지않는종목명123");

  await expect(page.getByTestId("stock-suggestions-empty")).toHaveText("일치하는 종목이 없습니다");
});

test("still supports typing a raw stock code directly without selecting a suggestion", async ({ page }) => {
  await page.route("**/api/stock-search**", (route) => route.fulfill({ json: { items: [] } }));
  await page.route("**/api/stock/005930", (route) => route.fulfill({ json: CHART_RESULT }));

  await page.goto("/stock");
  await page.getByLabel("종목코드").fill("005930");
  await page.getByRole("button", { name: "조회" }).click();

  await expect(page.getByTestId("stock-chart").locator("canvas").first()).toBeVisible();
});

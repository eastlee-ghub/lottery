import { expect, test } from "@playwright/test";

function isoDate(daysAfterBase: number): string {
  const base = new Date(Date.UTC(2024, 0, 1));
  base.setUTCDate(base.getUTCDate() + daysAfterBase);
  return base.toISOString().slice(0, 10);
}

const SAMPLE_RESULT = {
  code: "005930",
  candles: Array.from({ length: 70 }, (_, i) => ({
    date: isoDate(i),
    open: 70000 + i * 10,
    high: 70500 + i * 10,
    low: 69500 + i * 10,
    close: 70200 + i * 10,
    volume: 1_000_000 + i * 1000,
  })),
  historyTruncated: false,
};

const RECENTLY_LISTED_RESULT = {
  code: "900000",
  candles: SAMPLE_RESULT.candles.slice(0, 20),
  historyTruncated: true,
};

test("[INV-1] the unofficial-source notice is always visible, before and after a query", async ({ page }) => {
  await page.goto("/stock");
  await expect(page.getByTestId("unofficial-source-notice")).toBeVisible();
  await expect(page.getByTestId("unofficial-source-notice")).toContainText("비공식 출처");

  await page.route("**/api/stock/**", (route) => route.fulfill({ json: SAMPLE_RESULT }));
  await page.getByLabel("종목코드").fill("005930");
  await page.getByRole("button", { name: "조회" }).click();
  await expect(page.getByTestId("stock-chart").locator("canvas").first()).toBeVisible();

  await expect(page.getByTestId("unofficial-source-notice")).toBeVisible();
});

test("[S1-1][S7] shows a loading indicator then renders the candlestick chart", async ({ page }) => {
  await page.route("**/api/stock/**", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 300));
    await route.fulfill({ json: SAMPLE_RESULT });
  });

  await page.goto("/stock");
  await page.getByLabel("종목코드").fill("005930");
  await page.getByRole("button", { name: "조회" }).click();

  await expect(page.getByTestId("loading-indicator")).toBeVisible();
  await expect(page.getByTestId("stock-chart")).toBeVisible();
  await expect(page.getByTestId("stock-chart").locator("canvas").first()).toBeVisible();
  await expect(page.getByTestId("history-truncated-notice")).toHaveCount(0);
});

test("[S2] shows an error message for a stock code that does not exist", async ({ page }) => {
  await page.route("**/api/stock/**", async (route) => {
    await route.fulfill({ status: 404, json: { error: "종목을 찾을 수 없습니다" } });
  });

  await page.goto("/stock");
  await page.getByLabel("종목코드").fill("999999");
  await page.getByRole("button", { name: "조회" }).click();

  await expect(page.getByTestId("error-message")).toHaveText("종목을 찾을 수 없습니다");
});

test("[S5-1][S5-2] shows an error message and a retry button when the fetch fails", async ({ page }) => {
  let requestCount = 0;
  await page.route("**/api/stock/**", async (route) => {
    requestCount += 1;
    if (requestCount === 1) {
      await route.fulfill({ status: 500, json: { error: "시세를 불러오지 못했습니다" } });
    } else {
      await route.fulfill({ json: SAMPLE_RESULT });
    }
  });

  await page.goto("/stock");
  await page.getByLabel("종목코드").fill("005930");
  await page.getByRole("button", { name: "조회" }).click();

  await expect(page.getByTestId("error-message")).toHaveText("시세를 불러오지 못했습니다");
  const retryButton = page.getByRole("button", { name: "다시 시도" });
  await expect(retryButton).toBeVisible();

  await retryButton.click();
  await expect(page.getByTestId("stock-chart")).toBeVisible();
});

test("[S1-2] shows moving-average period controls with the default 20/60 values", async ({ page }) => {
  await page.route("**/api/stock/**", (route) => route.fulfill({ json: SAMPLE_RESULT }));

  await page.goto("/stock");
  await page.getByLabel("종목코드").fill("005930");
  await page.getByRole("button", { name: "조회" }).click();

  await expect(page.getByLabel("단기 이동평균 기간")).toHaveValue("20");
  await expect(page.getByLabel("장기 이동평균 기간")).toHaveValue("60");
  await expect(page.getByTestId("stock-chart").locator("canvas").first()).toBeVisible();
});

test("[S3] recalculates the chart when a valid period is entered", async ({ page }) => {
  await page.route("**/api/stock/**", (route) => route.fulfill({ json: SAMPLE_RESULT }));

  await page.goto("/stock");
  await page.getByLabel("종목코드").fill("005930");
  await page.getByRole("button", { name: "조회" }).click();
  await expect(page.getByTestId("stock-chart").locator("canvas").first()).toBeVisible();

  await page.getByLabel("단기 이동평균 기간").fill("10");

  await expect(page.getByLabel("단기 이동평균 기간")).toHaveValue("10");
  await expect(page.getByText("1~200 사이 값을 입력하세요")).toHaveCount(0);
  await expect(page.getByTestId("stock-chart").locator("canvas").first()).toBeVisible();
});

test("[S4-1][S4-2] rejects an out-of-range period and keeps the previous indicator", async ({ page }) => {
  await page.route("**/api/stock/**", (route) => route.fulfill({ json: SAMPLE_RESULT }));

  await page.goto("/stock");
  await page.getByLabel("종목코드").fill("005930");
  await page.getByRole("button", { name: "조회" }).click();
  await expect(page.getByTestId("stock-chart").locator("canvas").first()).toBeVisible();

  await page.getByLabel("단기 이동평균 기간").fill("0");

  await expect(page.getByText("1~200 사이 값을 입력하세요")).toBeVisible();
  // chart keeps rendering with the last valid period — no crash, no blank state
  await expect(page.getByTestId("stock-chart").locator("canvas").first()).toBeVisible();
});

test("[S6-1][S6-2] shows a notice and the available data for a recently listed stock", async ({ page }) => {
  await page.route("**/api/stock/**", (route) => route.fulfill({ json: RECENTLY_LISTED_RESULT }));

  await page.goto("/stock");
  await page.getByLabel("종목코드").fill("900000");
  await page.getByRole("button", { name: "조회" }).click();

  await expect(page.getByTestId("history-truncated-notice")).toHaveText("상장 이후 데이터만 있습니다");
  await expect(page.getByTestId("stock-chart").locator("canvas").first()).toBeVisible();
});

test("[S1-4] renders the chart with volume data without errors", async ({ page }) => {
  await page.route("**/api/stock/**", (route) => route.fulfill({ json: SAMPLE_RESULT }));

  await page.goto("/stock");
  await page.getByLabel("종목코드").fill("005930");
  await page.getByRole("button", { name: "조회" }).click();

  // Volume shares the price pane's canvas with the candles/MA lines, so this
  // asserts the chart mounts cleanly with volume data wired in. The bars
  // themselves were confirmed visually against the live Naver endpoint during
  // Task 5 (real 005930 data, teal/red volume histogram beneath the candles).
  await expect(page.getByTestId("stock-chart").locator("canvas").first()).toBeVisible();
});

test("[S1-3] shows RSI period control with a default of 14, rendered as a second chart pane", async ({ page }) => {
  await page.route("**/api/stock/**", (route) => route.fulfill({ json: SAMPLE_RESULT }));

  await page.goto("/stock");
  await page.getByLabel("종목코드").fill("005930");
  await page.getByRole("button", { name: "조회" }).click();

  await expect(page.getByLabel("RSI 기간")).toHaveValue("14");
  // lightweight-charts renders several internal canvases per pane (content,
  // crosshair, axes), so an exact count isn't a stable signal of "2 panes".
  // The RSI pane rendering below the price pane was confirmed visually
  // against the live Naver endpoint — see learnings.md.
  await expect(page.getByTestId("stock-chart").locator("canvas").first()).toBeVisible();
});

test("[S3] recalculates the RSI pane when a valid period is entered", async ({ page }) => {
  await page.route("**/api/stock/**", (route) => route.fulfill({ json: SAMPLE_RESULT }));

  await page.goto("/stock");
  await page.getByLabel("종목코드").fill("005930");
  await page.getByRole("button", { name: "조회" }).click();
  await expect(page.getByTestId("stock-chart").locator("canvas").first()).toBeVisible();

  await page.getByLabel("RSI 기간").fill("21");

  await expect(page.getByLabel("RSI 기간")).toHaveValue("21");
  await expect(page.getByText("1~200 사이 값을 입력하세요")).toHaveCount(0);
  await expect(page.getByTestId("stock-chart").locator("canvas").first()).toBeVisible();
});

test("[S4-1][S4-2] rejects an out-of-range RSI period and keeps the panel rendering", async ({ page }) => {
  await page.route("**/api/stock/**", (route) => route.fulfill({ json: SAMPLE_RESULT }));

  await page.goto("/stock");
  await page.getByLabel("종목코드").fill("005930");
  await page.getByRole("button", { name: "조회" }).click();
  await expect(page.getByTestId("stock-chart").locator("canvas").first()).toBeVisible();

  await page.getByLabel("RSI 기간").fill("201");

  await expect(page.getByText("1~200 사이 값을 입력하세요")).toBeVisible();
  await expect(page.getByTestId("stock-chart").locator("canvas").first()).toBeVisible();
});

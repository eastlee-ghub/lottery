import * as cheerio from "cheerio";
import type { Candle, StockQueryResult } from "@/types/stock";
import { StockNotFoundError } from "@/types/stock";

const SISE_DAY_URL = "https://finance.naver.com/item/sise_day.naver";
const MAX_PAGES = 500; // hard stop against unbounded pagination

// Naver serves a bot-block page (no table.type2 rows) to requests without a
// browser-like User-Agent, which parsePage would otherwise misread as "no
// data" and misreport as StockNotFoundError for every code.
export const NAVER_REQUEST_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
};

function toDate(text: string): string {
  // "2024.03.15" -> "2024-03-15" (dateText is already regex-validated by the caller)
  return text.trim().replace(/\./g, "-");
}

function toNumber(text: string): number {
  return Number(text.replace(/,/g, "").trim());
}

function parsePage(html: string): Candle[] {
  const $ = cheerio.load(html);
  const candles: Candle[] = [];

  $("table.type2 tr").each((_, row) => {
    const cells = $(row).find("td");
    if (cells.length !== 7) return;

    const dateText = $(cells[0]).text().trim();
    if (!/^\d{4}\.\d{2}\.\d{2}$/.test(dateText)) return;

    candles.push({
      date: toDate(dateText),
      close: toNumber($(cells[1]).text()),
      open: toNumber($(cells[3]).text()),
      high: toNumber($(cells[4]).text()),
      low: toNumber($(cells[5]).text()),
      volume: toNumber($(cells[6]).text()),
    });
  });

  return candles;
}

export async function fetchDailyCandles(code: string, minTradingDays: number): Promise<StockQueryResult> {
  const collected: Candle[] = [];
  let page = 1;
  let historyTruncated = false;

  while (collected.length < minTradingDays) {
    const response = await fetch(`${SISE_DAY_URL}?code=${encodeURIComponent(code)}&page=${page}`, {
      headers: NAVER_REQUEST_HEADERS,
    });
    const html = await response.text();
    const pageCandles = parsePage(html);

    if (pageCandles.length === 0) {
      if (page === 1) throw new StockNotFoundError(code);
      historyTruncated = true;
      break;
    }

    // Naver lists rows newest-first per page; oldest-first makes overlap checks read naturally.
    const ascendingPageCandles = pageCandles.toReversed();
    const oldestCollectedDate = collected[0]?.date;

    // Once a code's real history is exhausted, Naver does NOT return an empty
    // table for further page numbers — it clamps and re-serves the last valid
    // page verbatim (confirmed against a real thinly-traded ETF). Detect that
    // by dropping any row whose date isn't strictly older than what we already
    // have; if nothing new survives (or only part of the page does), history
    // is truncated and further pages would just repeat the same clamp.
    const newCandles =
      oldestCollectedDate === undefined
        ? ascendingPageCandles
        : ascendingPageCandles.filter((c) => c.date < oldestCollectedDate);

    if (newCandles.length === 0) {
      historyTruncated = true;
      break;
    }

    collected.unshift(...newCandles);

    if (newCandles.length < ascendingPageCandles.length || page >= MAX_PAGES) {
      historyTruncated = true;
      break;
    }
    page += 1;
  }

  const trimmed = collected.length > minTradingDays ? collected.slice(collected.length - minTradingDays) : collected;

  return {
    code,
    candles: trimmed,
    historyTruncated,
  };
}

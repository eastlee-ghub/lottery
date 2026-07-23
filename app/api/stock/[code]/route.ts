import { fetchDailyCandles } from "@/services/naverStockService";
import { StockNotFoundError } from "@/types/stock";

// Display window (~65 trading days) + longest allowed indicator period (200)
export const HISTORY_TRADING_DAYS = 265;

export async function GET(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;

  try {
    const result = await fetchDailyCandles(code, HISTORY_TRADING_DAYS);
    return Response.json(result);
  } catch (error) {
    if (error instanceof StockNotFoundError) {
      return Response.json({ error: "종목을 찾을 수 없습니다" }, { status: 404 });
    }
    return Response.json({ error: "시세를 불러오지 못했습니다" }, { status: 500 });
  }
}

import { searchStocksByQuery } from "@/services/naverStockSearchService";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim() ?? "";

  if (!query) return Response.json({ items: [] });

  try {
    const items = await searchStocksByQuery(query);
    return Response.json({ items });
  } catch {
    return Response.json({ items: [] });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { getActiveTableById, getOpenOrdersByTable } from "@/lib/queries";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ tableId: string }> }
) {
  const { tableId } = await context.params;
  const parsedId = Number(tableId);
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    return NextResponse.json({ error: "无效的桌号参数" }, { status: 400 });
  }

  try {
    const table = await getActiveTableById(parsedId);
    if (!table) {
      return NextResponse.json({ error: "未找到该桌台" }, { status: 404 });
    }

    const orders = await getOpenOrdersByTable(parsedId);
    const grandTotalCents = orders.reduce((sum, o) => sum + o.total_cents, 0);
    return NextResponse.json({ table, orders, grandTotalCents });
  } catch (err) {
    console.error("Failed to fetch table orders:", err);
    return NextResponse.json({ error: "获取订单失败" }, { status: 500 });
  }
}

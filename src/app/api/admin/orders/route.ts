import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { getOrdersForAdmin } from "@/lib/queries";

export async function GET(request: NextRequest) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  const statusParam = request.nextUrl.searchParams.get("status");
  const status = statusParam === "COMPLETED" ? "COMPLETED" : "OPEN";

  try {
    const orders = await getOrdersForAdmin(status, status === "OPEN" ? 100 : 30);
    const latestOrderId = orders.length > 0 ? Math.max(...orders.map((o) => o.id)) : 0;
    return NextResponse.json({ orders, latestOrderId });
  } catch (err) {
    console.error("Failed to fetch admin orders:", err);
    return NextResponse.json({ error: "加载订单失败" }, { status: 500 });
  }
}

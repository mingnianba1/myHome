import { NextRequest, NextResponse } from "next/server";
import { getActiveTableById, getCustomerMenuData } from "@/lib/queries";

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
      return NextResponse.json({ error: "未找到该桌台或已停用" }, { status: 404 });
    }

    const menuData = await getCustomerMenuData();
    return NextResponse.json({ table, ...menuData });
  } catch (err) {
    console.error("Failed to fetch table menu:", err);
    return NextResponse.json({ error: "加载菜单失败，请稍后重试" }, { status: 500 });
  }
}

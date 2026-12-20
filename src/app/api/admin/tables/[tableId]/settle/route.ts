import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { query } from "@/lib/db";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ tableId: string }> }
) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  const { tableId } = await context.params;
  const id = Number(tableId);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "无效桌号" }, { status: 400 });
  }

  try {
    const res = await query<{ id: number }>(
      `UPDATE orders
       SET status = 'COMPLETED', completed_at = NOW()
       WHERE table_id = $1 AND status = 'OPEN'
       RETURNING id`,
      [id]
    );
    return NextResponse.json({
      ok: true,
      settledCount: res.rows.length,
    });
  } catch (err) {
    console.error("Failed to settle table:", err);
    return NextResponse.json({ error: "结账清台失败" }, { status: 500 });
  }
}

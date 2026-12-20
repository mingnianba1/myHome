import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { query } from "@/lib/db";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ tableId: string }> }
) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  const { tableId } = await context.params;
  const id = Number(tableId);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "无效桌号" }, { status: 400 });
  }

  let body: { name?: string; capacity?: number; sortOrder?: number };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求数据无效" }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const capacity = Number(body.capacity ?? 4);

  if (!name) {
    return NextResponse.json({ error: "桌号名称不能为空" }, { status: 400 });
  }

  try {
    const res = await query(
      `UPDATE dining_tables
       SET name = $1, capacity = $2
       WHERE id = $3 AND is_active = TRUE
       RETURNING id, name, capacity, sort_order, is_active`,
      [name, capacity, id]
    );
    if (res.rows.length === 0) {
      return NextResponse.json({ error: "桌台不存在" }, { status: 404 });
    }
    return NextResponse.json({ table: res.rows[0] });
  } catch (err) {
    console.error("Failed to update table:", err);
    return NextResponse.json({ error: "更新桌台失败（名称可能重复）" }, { status: 400 });
  }
}

export async function DELETE(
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
    // 若有未结账订单不允许删除
    const openRes = await query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt FROM orders WHERE table_id = $1 AND status = 'OPEN'`,
      [id]
    );
    if (Number(openRes.rows[0]?.cnt ?? 0) > 0) {
      return NextResponse.json(
        { error: "该桌当前还有未结账订单，请先结账清台后再删除" },
        { status: 409 }
      );
    }

    // 软停用保留历史订单外键完整性
    const res = await query(
      `UPDATE dining_tables SET is_active = FALSE WHERE id = $1 RETURNING id`,
      [id]
    );
    if (res.rows.length === 0) {
      return NextResponse.json({ error: "桌台不存在" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Failed to delete table:", err);
    return NextResponse.json({ error: "删除桌台失败" }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { query } from "@/lib/db";
import type { DiningTable } from "@/types";

export async function GET() {
  const denied = await requireAdminApi();
  if (denied) return denied;

  try {
    const res = await query<DiningTable & { open_order_count: number }>(
      `SELECT t.id, t.name, t.capacity, t.sort_order, t.is_active, t.created_at, t.updated_at,
              COUNT(o.id) FILTER (WHERE o.status = 'OPEN')::int AS open_order_count
       FROM dining_tables t
       LEFT JOIN orders o ON o.table_id = t.id
       WHERE t.is_active = TRUE
       GROUP BY t.id
       ORDER BY t.sort_order ASC, t.id ASC`
    );
    return NextResponse.json({ tables: res.rows });
  } catch (err) {
    console.error("Failed to fetch tables:", err);
    return NextResponse.json({ error: "加载桌台列表失败" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  let body: { name?: string; capacity?: number; sortOrder?: number };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求数据无效" }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const capacity = Number(body.capacity ?? 4);
  const sortOrder = Number(body.sortOrder ?? 0);

  if (!name || name.length > 50) {
    return NextResponse.json({ error: "请输入 1-50 字的桌号名称" }, { status: 400 });
  }
  if (!Number.isInteger(capacity) || capacity <= 0 || capacity > 50) {
    return NextResponse.json({ error: "建议容纳人数应在 1-50 之间" }, { status: 400 });
  }

  try {
    const res = await query<DiningTable>(
      `INSERT INTO dining_tables (name, capacity, sort_order, is_active)
       VALUES ($1, $2, $3, TRUE)
       ON CONFLICT (name) DO UPDATE
         SET is_active = TRUE, capacity = EXCLUDED.capacity, sort_order = EXCLUDED.sort_order
       RETURNING id, name, capacity, sort_order, is_active, created_at, updated_at`,
      [name, capacity, Number.isFinite(sortOrder) ? sortOrder : 0]
    );
    return NextResponse.json({ table: res.rows[0] }, { status: 201 });
  } catch (err) {
    console.error("Failed to create table:", err);
    return NextResponse.json({ error: "创建桌台失败" }, { status: 500 });
  }
}

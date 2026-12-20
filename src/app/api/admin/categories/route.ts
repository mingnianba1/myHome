import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { query } from "@/lib/db";
import type { Category } from "@/types";

export async function GET() {
  const denied = await requireAdminApi();
  if (denied) return denied;

  try {
    const res = await query<Category>(
      `SELECT id, name, sort_order, is_active
       FROM categories
       WHERE is_active = TRUE
       ORDER BY sort_order ASC, id ASC`
    );
    return NextResponse.json({ categories: res.rows });
  } catch (err) {
    console.error("Failed to fetch categories:", err);
    return NextResponse.json({ error: "加载分类失败" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  let body: { name?: string; sortOrder?: number };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求格式错误" }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name || name.length > 50) {
    return NextResponse.json({ error: "请输入有效的分类名称" }, { status: 400 });
  }

  try {
    const res = await query<Category>(
      `INSERT INTO categories (name, sort_order, is_active)
       VALUES ($1, $2, TRUE)
       ON CONFLICT (name) DO UPDATE SET is_active = TRUE
       RETURNING id, name, sort_order, is_active`,
      [name, Number(body.sortOrder ?? 99)]
    );
    return NextResponse.json({ category: res.rows[0] }, { status: 201 });
  } catch (err) {
    console.error("Failed to create category:", err);
    return NextResponse.json({ error: "创建分类失败" }, { status: 500 });
  }
}

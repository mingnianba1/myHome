import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { query } from "@/lib/db";
import type { Dish, DishSpecGroup } from "@/types";

function sanitizeSpecs(raw: unknown): DishSpecGroup[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((g): g is DishSpecGroup => Boolean(g && typeof g === "object" && "name" in g))
    .map((g) => ({
      name: String(g.name).trim(),
      required: Boolean(g.required ?? true),
      options: Array.isArray(g.options)
        ? g.options
            .filter((o) => o && typeof o === "object" && String(o.label ?? "").trim())
            .map((o) => ({
              label: String(o.label).trim(),
              priceDeltaCents: Math.max(0, Math.round(Number(o.priceDeltaCents) || 0)),
            }))
        : [],
    }))
    .filter((g) => g.name && g.options.length > 0);
}

export async function GET(request: NextRequest) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  const search = request.nextUrl.searchParams.get("q")?.trim() ?? "";

  try {
    const res = await query<Dish>(
      `SELECT d.id, d.category_id, c.name AS category_name, d.name,
              d.price_cents, d.unit, d.description, d.image_url, d.specs,
              d.is_signature, d.is_seasonal, d.seasonal_tag,
              d.is_sold_out, d.is_active, d.sort_order
       FROM dishes d
       JOIN categories c ON c.id = d.category_id
       WHERE d.is_active = TRUE
         AND ($1 = '' OR d.name ILIKE '%' || $1 || '%' OR c.name ILIKE '%' || $1 || '%')
       ORDER BY c.sort_order ASC, d.sort_order ASC, d.id DESC`,
      [search]
    );
    return NextResponse.json({ dishes: res.rows });
  } catch (err) {
    console.error("Failed to fetch dishes:", err);
    return NextResponse.json({ error: "加载菜品失败" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求数据无效" }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const categoryId = Number(body.category_id);
  const priceCents = Math.round(Number(body.price_cents));
  const unit = typeof body.unit === "string" && body.unit.trim() ? body.unit.trim() : "份";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const imageUrl =
    typeof body.image_url === "string" && body.image_url.trim()
      ? body.image_url.trim()
      : null;
  const specs = sanitizeSpecs(body.specs);
  const isSignature = Boolean(body.is_signature);
  const isSeasonal = Boolean(body.is_seasonal);
  const seasonalTag =
    isSeasonal && typeof body.seasonal_tag === "string" && body.seasonal_tag.trim()
      ? body.seasonal_tag.trim().slice(0, 30)
      : null;
  const isSoldOut = Boolean(body.is_sold_out);
  const sortOrder = Number.isFinite(Number(body.sort_order))
    ? Math.round(Number(body.sort_order))
    : 0;

  if (!name || name.length > 100) {
    return NextResponse.json({ error: "请输入 1-100 字的菜品名称" }, { status: 400 });
  }
  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    return NextResponse.json({ error: "请选择菜品分类" }, { status: 400 });
  }
  if (!Number.isFinite(priceCents) || priceCents < 0) {
    return NextResponse.json({ error: "价格不能为负数" }, { status: 400 });
  }

  try {
    const res = await query<Dish>(
      `INSERT INTO dishes (
         category_id, name, price_cents, unit, description, image_url,
         specs, is_signature, is_seasonal, seasonal_tag, is_sold_out, sort_order
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,$11,$12)
       RETURNING id, category_id, name, price_cents, unit, description, image_url,
                 specs, is_signature, is_seasonal, seasonal_tag, is_sold_out, is_active, sort_order`,
      [
        categoryId,
        name,
        priceCents,
        unit,
        description,
        imageUrl,
        JSON.stringify(specs),
        isSignature,
        isSeasonal,
        seasonalTag,
        isSoldOut,
        sortOrder,
      ]
    );
    return NextResponse.json({ dish: res.rows[0] }, { status: 201 });
  } catch (err) {
    console.error("Failed to create dish:", err);
    return NextResponse.json({ error: "新增菜品失败" }, { status: 500 });
  }
}

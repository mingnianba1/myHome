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

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  const { id } = await context.params;
  const dishId = Number(id);
  if (!Number.isInteger(dishId) || dishId <= 0) {
    return NextResponse.json({ error: "无效菜品ID" }, { status: 400 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求数据无效" }, { status: 400 });
  }

  try {
    // 快捷估清切换分支
    if (Object.keys(body).length === 1 && "is_sold_out" in body) {
      const res = await query<Dish>(
        `UPDATE dishes
         SET is_sold_out = $1
         WHERE id = $2 AND is_active = TRUE
         RETURNING id, category_id, name, price_cents, unit, description, image_url,
                   specs, is_signature, is_seasonal, seasonal_tag, is_sold_out, is_active, sort_order`,
        [Boolean(body.is_sold_out), dishId]
      );
      if (res.rows.length === 0) {
        return NextResponse.json({ error: "菜品不存在" }, { status: 404 });
      }
      return NextResponse.json({ dish: res.rows[0] });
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

    if (!name || !Number.isInteger(categoryId) || categoryId <= 0 || priceCents < 0) {
      return NextResponse.json({ error: "菜品信息填写不完整" }, { status: 400 });
    }

    const res = await query<Dish>(
      `UPDATE dishes
       SET category_id = $1, name = $2, price_cents = $3, unit = $4,
           description = $5, image_url = $6, specs = $7::jsonb,
           is_signature = $8, is_seasonal = $9, seasonal_tag = $10,
           is_sold_out = $11, sort_order = $12
       WHERE id = $13 AND is_active = TRUE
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
        dishId,
      ]
    );
    if (res.rows.length === 0) {
      return NextResponse.json({ error: "菜品不存在" }, { status: 404 });
    }
    return NextResponse.json({ dish: res.rows[0] });
  } catch (err) {
    console.error("Failed to update dish:", err);
    return NextResponse.json({ error: "更新菜品失败" }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  const { id } = await context.params;
  const dishId = Number(id);
  if (!Number.isInteger(dishId) || dishId <= 0) {
    return NextResponse.json({ error: "无效菜品ID" }, { status: 400 });
  }

  try {
    const res = await query(
      `UPDATE dishes SET is_active = FALSE WHERE id = $1 RETURNING id`,
      [dishId]
    );
    if (res.rows.length === 0) {
      return NextResponse.json({ error: "菜品不存在" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Failed to delete dish:", err);
    return NextResponse.json({ error: "删除菜品失败" }, { status: 500 });
  }
}

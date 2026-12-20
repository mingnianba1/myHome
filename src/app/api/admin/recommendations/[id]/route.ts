import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { query, withTransaction } from "@/lib/db";
import { getAllRecommendationsForAdmin } from "@/lib/queries";

interface IncomingRecItem {
  dish_id: number;
  group_name?: string;
  quantity?: number;
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  const { id } = await context.params;
  const menuId = Number(id);
  if (!Number.isInteger(menuId) || menuId <= 0) {
    return NextResponse.json({ error: "无效方案ID" }, { status: 400 });
  }

  let body: {
    name?: string;
    scene_tag?: string;
    guest_count_label?: string;
    description?: string;
    cover_image_url?: string | null;
    is_active?: boolean;
    sort_order?: number;
    items?: IncomingRecItem[];
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求数据无效" }, { status: 400 });
  }

  try {
    // 快捷上下架切换
    if (Object.keys(body).length === 1 && "is_active" in body) {
      const res = await query(
        `UPDATE recommendation_menus SET is_active = $1 WHERE id = $2 RETURNING id`,
        [Boolean(body.is_active), menuId]
      );
      if (res.rows.length === 0) {
        return NextResponse.json({ error: "方案不存在" }, { status: 404 });
      }
      return NextResponse.json({ ok: true });
    }

    const name = typeof body.name === "string" ? body.name.trim() : "";
    const sceneTag = typeof body.scene_tag === "string" ? body.scene_tag.trim() : "4-6人聚餐";
    const guestCountLabel =
      typeof body.guest_count_label === "string" && body.guest_count_label.trim()
        ? body.guest_count_label.trim()
        : "4-6人";
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const coverImageUrl =
      typeof body.cover_image_url === "string" && body.cover_image_url.trim()
        ? body.cover_image_url.trim()
        : null;
    const isActive = body.is_active !== false;
    const sortOrder = Number.isFinite(Number(body.sort_order))
      ? Math.round(Number(body.sort_order))
      : 0;
    const items = Array.isArray(body.items) ? body.items : [];

    if (!name || items.length === 0) {
      return NextResponse.json(
        { error: "请填写方案名称并至少选择一道菜品" },
        { status: 400 }
      );
    }

    await withTransaction(async (client) => {
      const upd = await client.query(
        `UPDATE recommendation_menus
         SET name = $1, scene_tag = $2, guest_count_label = $3,
             description = $4, cover_image_url = $5, is_active = $6, sort_order = $7
         WHERE id = $8
         RETURNING id`,
        [name, sceneTag, guestCountLabel, description, coverImageUrl, isActive, sortOrder, menuId]
      );
      if (upd.rows.length === 0) {
        throw { status: 404, message: "方案不存在" };
      }

      await client.query(
        `DELETE FROM recommendation_menu_items WHERE menu_id = $1`,
        [menuId]
      );

      const seen = new Set<number>();
      let idx = 1;
      for (const it of items) {
        const dId = Number(it.dish_id);
        if (!Number.isInteger(dId) || dId <= 0 || seen.has(dId)) continue;
        seen.add(dId);
        const qty = Math.max(1, Math.min(20, Math.round(Number(it.quantity) || 1)));
        const groupName =
          typeof it.group_name === "string" && it.group_name.trim()
            ? it.group_name.trim()
            : "热菜";
        await client.query(
          `INSERT INTO recommendation_menu_items (menu_id, dish_id, group_name, quantity, sort_order)
           VALUES ($1,$2,$3,$4,$5)`,
          [menuId, dId, groupName, qty, idx++]
        );
      }
    });

    const recommendations = await getAllRecommendationsForAdmin();
    const updated = recommendations.find((r) => r.id === menuId);
    return NextResponse.json({ recommendation: updated });
  } catch (err) {
    if (typeof err === "object" && err !== null && "status" in err && "message" in err) {
      const e = err as { status: number; message: string };
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    console.error("Failed to update recommendation:", err);
    return NextResponse.json({ error: "更新推荐菜单失败" }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  const { id } = await context.params;
  const menuId = Number(id);
  if (!Number.isInteger(menuId) || menuId <= 0) {
    return NextResponse.json({ error: "无效方案ID" }, { status: 400 });
  }

  try {
    const res = await query(
      `DELETE FROM recommendation_menus WHERE id = $1 RETURNING id`,
      [menuId]
    );
    if (res.rows.length === 0) {
      return NextResponse.json({ error: "方案不存在" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Failed to delete recommendation:", err);
    return NextResponse.json({ error: "删除推荐菜单失败" }, { status: 500 });
  }
}

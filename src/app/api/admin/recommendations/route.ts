import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { withTransaction } from "@/lib/db";
import { getAllRecommendationsForAdmin } from "@/lib/queries";

interface IncomingRecItem {
  dish_id: number;
  group_name?: string;
  quantity?: number;
}

export async function GET() {
  const denied = await requireAdminApi();
  if (denied) return denied;

  try {
    const recommendations = await getAllRecommendationsForAdmin();
    return NextResponse.json({ recommendations });
  } catch (err) {
    console.error("Failed to load recommendations:", err);
    return NextResponse.json({ error: "加载推荐菜单失败" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const denied = await requireAdminApi();
  if (denied) return denied;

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

  if (!name) {
    return NextResponse.json({ error: "请填写方案名称" }, { status: 400 });
  }
  if (items.length === 0) {
    return NextResponse.json({ error: "请至少勾选一道菜品加入方案" }, { status: 400 });
  }

  try {
    const menuId = await withTransaction(async (client) => {
      const res = await client.query<{ id: number }>(
        `INSERT INTO recommendation_menus (
           name, scene_tag, guest_count_label, description, cover_image_url, is_active, sort_order
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7)
         RETURNING id`,
        [name, sceneTag, guestCountLabel, description, coverImageUrl, isActive, sortOrder]
      );
      const id = res.rows[0].id;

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
          [id, dId, groupName, qty, idx++]
        );
      }

      return id;
    });

    const recommendations = await getAllRecommendationsForAdmin();
    const created = recommendations.find((r) => r.id === menuId);
    return NextResponse.json({ recommendation: created }, { status: 201 });
  } catch (err) {
    console.error("Failed to create recommendation:", err);
    return NextResponse.json({ error: "创建推荐菜单失败" }, { status: 500 });
  }
}

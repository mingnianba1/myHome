import { query } from "@/lib/db";
import type {
  Category,
  DiningTable,
  Dish,
  Order,
  OrderItem,
  RecommendationMenu,
  RecommendationMenuItem,
} from "@/types";

export async function getActiveTableById(
  tableId: number
): Promise<DiningTable | null> {
  const res = await query<DiningTable>(
    `SELECT id, name, capacity, sort_order, is_active, created_at, updated_at
     FROM dining_tables
     WHERE id = $1 AND is_active = TRUE
     LIMIT 1`,
    [tableId]
  );
  return res.rows[0] ?? null;
}

export async function getCustomerMenuData() {
  const [catRes, dishRes, recRes, recItemRes] = await Promise.all([
    query<Category>(
      `SELECT id, name, sort_order, is_active
       FROM categories
       WHERE is_active = TRUE
       ORDER BY sort_order ASC, id ASC`
    ),
    query<Dish>(
      `SELECT d.id, d.category_id, c.name AS category_name, d.name,
              d.price_cents, d.unit, d.description, d.image_url, d.specs,
              d.is_signature, d.is_seasonal, d.seasonal_tag,
              d.is_sold_out, d.is_active, d.sort_order
       FROM dishes d
       JOIN categories c ON c.id = d.category_id
       WHERE d.is_active = TRUE AND c.is_active = TRUE
       ORDER BY c.sort_order ASC, d.sort_order ASC, d.id ASC`
    ),
    query<Omit<RecommendationMenu, "items" | "total_reference_cents">>(
      `SELECT id, name, scene_tag, guest_count_label, description,
              cover_image_url, is_active, sort_order
       FROM recommendation_menus
       WHERE is_active = TRUE
       ORDER BY sort_order ASC, id ASC`
    ),
    query<RecommendationMenuItem>(
      `SELECT rmi.id, rmi.menu_id, rmi.dish_id, rmi.group_name,
              rmi.quantity, rmi.sort_order
       FROM recommendation_menu_items rmi
       JOIN recommendation_menus rm ON rm.id = rmi.menu_id
       WHERE rm.is_active = TRUE
       ORDER BY rmi.sort_order ASC, rmi.id ASC`
    ),
  ]);

  const dishById = new Map<number, Dish>();
  for (const d of dishRes.rows) {
    dishById.set(d.id, d);
  }

  const itemsByMenuId = new Map<number, RecommendationMenuItem[]>();
  for (const item of recItemRes.rows) {
    const dish = dishById.get(item.dish_id);
    if (!dish) continue;
    const list = itemsByMenuId.get(item.menu_id) ?? [];
    list.push({ ...item, dish });
    itemsByMenuId.set(item.menu_id, list);
  }

  const recommendations: RecommendationMenu[] = recRes.rows.map((m) => {
    const items = itemsByMenuId.get(m.id) ?? [];
    const totalReferenceCents = items.reduce(
      (sum, it) => sum + (it.dish ? it.dish.price_cents * it.quantity : 0),
      0
    );
    return {
      ...m,
      items,
      total_reference_cents: totalReferenceCents,
    };
  });

  return {
    categories: catRes.rows,
    dishes: dishRes.rows,
    recommendations,
  };
}

export async function getAllRecommendationsForAdmin(): Promise<
  RecommendationMenu[]
> {
  const [dishRes, recRes, recItemRes] = await Promise.all([
    query<Dish>(
      `SELECT d.id, d.category_id, c.name AS category_name, d.name,
              d.price_cents, d.unit, d.description, d.image_url, d.specs,
              d.is_signature, d.is_seasonal, d.seasonal_tag,
              d.is_sold_out, d.is_active, d.sort_order
       FROM dishes d
       JOIN categories c ON c.id = d.category_id
       WHERE d.is_active = TRUE`
    ),
    query<Omit<RecommendationMenu, "items" | "total_reference_cents">>(
      `SELECT id, name, scene_tag, guest_count_label, description,
              cover_image_url, is_active, sort_order
       FROM recommendation_menus
       ORDER BY sort_order ASC, id DESC`
    ),
    query<RecommendationMenuItem>(
      `SELECT id, menu_id, dish_id, group_name, quantity, sort_order
       FROM recommendation_menu_items
       ORDER BY sort_order ASC, id ASC`
    ),
  ]);

  const dishById = new Map<number, Dish>();
  for (const d of dishRes.rows) {
    dishById.set(d.id, d);
  }

  const itemsByMenuId = new Map<number, RecommendationMenuItem[]>();
  for (const item of recItemRes.rows) {
    const dish = dishById.get(item.dish_id);
    if (!dish) continue;
    const list = itemsByMenuId.get(item.menu_id) ?? [];
    list.push({ ...item, dish });
    itemsByMenuId.set(item.menu_id, list);
  }

  return recRes.rows.map((m) => {
    const items = itemsByMenuId.get(m.id) ?? [];
    const totalReferenceCents = items.reduce(
      (sum, it) => sum + (it.dish ? it.dish.price_cents * it.quantity : 0),
      0
    );
    return {
      ...m,
      items,
      total_reference_cents: totalReferenceCents,
    };
  });
}

async function attachOrderItems(
  orders: Omit<Order, "items">[]
): Promise<Order[]> {
  if (orders.length === 0) return [];
  const ids = orders.map((o) => Number(o.id));
  const itemRes = await query<OrderItem>(
    `SELECT id, order_id, dish_id, dish_name_snapshot, unit_price_cents,
            selected_specs, quantity, canceled_quantity, subtotal_cents, created_at
     FROM order_items
     WHERE order_id = ANY($1::bigint[])
     ORDER BY id ASC`,
    [ids]
  );

  const itemsByOrder = new Map<number, OrderItem[]>();
  for (const row of itemRes.rows) {
    const orderId = Number(row.order_id);
    const list = itemsByOrder.get(orderId) ?? [];
    list.push({
      ...row,
      id: Number(row.id),
      order_id: orderId,
    });
    itemsByOrder.set(orderId, list);
  }

  return orders.map((o) => ({
    ...o,
    id: Number(o.id),
    items: itemsByOrder.get(Number(o.id)) ?? [],
  }));
}

export async function getOpenOrdersByTable(tableId: number): Promise<Order[]> {
  const res = await query<Omit<Order, "items">>(
    `SELECT id, order_no, table_id, table_name_snapshot, is_addon, status,
            note, total_cents, created_at, updated_at, completed_at
     FROM orders
     WHERE table_id = $1 AND status = 'OPEN'
     ORDER BY created_at ASC, id ASC`,
    [tableId]
  );
  return attachOrderItems(res.rows);
}

export async function getOrdersForAdmin(
  status: "OPEN" | "COMPLETED" = "OPEN",
  limit = 100
): Promise<Order[]> {
  const res = await query<Omit<Order, "items">>(
    `SELECT id, order_no, table_id, table_name_snapshot, is_addon, status,
            note, total_cents, created_at, updated_at, completed_at
     FROM orders
     WHERE status = $1
     ORDER BY created_at DESC, id DESC
     LIMIT $2`,
    [status, limit]
  );
  return attachOrderItems(res.rows);
}

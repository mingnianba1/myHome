import { query } from "@/lib/db";
import type { Category, Dish } from "@/types";
import { MenuManager } from "@/components/admin/MenuManager";

export const dynamic = "force-dynamic";

export default async function AdminMenuPage() {
  const [catRes, dishRes] = await Promise.all([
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
       WHERE d.is_active = TRUE
       ORDER BY c.sort_order ASC, d.sort_order ASC, d.id DESC`
    ),
  ]);

  return (
    <MenuManager
      initialCategories={catRes.rows}
      initialDishes={dishRes.rows}
    />
  );
}

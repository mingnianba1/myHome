import { query } from "@/lib/db";
import { getAllRecommendationsForAdmin } from "@/lib/queries";
import type { Dish } from "@/types";
import { RecommendationManager } from "@/components/admin/RecommendationManager";

export const dynamic = "force-dynamic";

export default async function AdminRecommendationsPage() {
  const [recommendations, dishRes] = await Promise.all([
    getAllRecommendationsForAdmin(),
    query<Dish>(
      `SELECT d.id, d.category_id, c.name AS category_name, d.name,
              d.price_cents, d.unit, d.description, d.image_url, d.specs,
              d.is_signature, d.is_seasonal, d.seasonal_tag,
              d.is_sold_out, d.is_active, d.sort_order
       FROM dishes d
       JOIN categories c ON c.id = d.category_id
       WHERE d.is_active = TRUE
       ORDER BY c.sort_order ASC, d.sort_order ASC, d.id ASC`
    ),
  ]);

  return (
    <RecommendationManager
      initialRecommendations={recommendations}
      dishes={dishRes.rows}
    />
  );
}

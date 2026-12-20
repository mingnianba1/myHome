import { query } from "@/lib/db";
import type { DiningTable } from "@/types";
import { TableQrManager } from "@/components/admin/TableQrManager";

export const dynamic = "force-dynamic";

export default async function AdminTablesPage() {
  const res = await query<DiningTable & { open_order_count: number }>(
    `SELECT t.id, t.name, t.capacity, t.sort_order, t.is_active, t.created_at, t.updated_at,
            COUNT(o.id) FILTER (WHERE o.status = 'OPEN')::int AS open_order_count
     FROM dining_tables t
     LEFT JOIN orders o ON o.table_id = t.id
     WHERE t.is_active = TRUE
     GROUP BY t.id
     ORDER BY t.sort_order ASC, t.id ASC`
  );

  return <TableQrManager initialTables={res.rows} />;
}

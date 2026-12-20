import { getOrdersForAdmin } from "@/lib/queries";
import { OrdersBoard } from "@/components/admin/OrdersBoard";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage() {
  const initialOrders = await getOrdersForAdmin("OPEN", 100);
  return <OrdersBoard initialOrders={initialOrders} />;
}

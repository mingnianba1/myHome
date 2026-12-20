import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { withTransaction } from "@/lib/db";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ orderId: string; itemId: string }> }
) {
  const denied = await requireAdminApi();
  if (denied) return denied;

  const { orderId, itemId } = await context.params;
  const oId = Number(orderId);
  const iId = Number(itemId);
  if (!Number.isInteger(oId) || oId <= 0 || !Number.isInteger(iId) || iId <= 0) {
    return NextResponse.json({ error: "参数无效" }, { status: 400 });
  }

  let body: { cancelDelta?: number; canceledQuantity?: number };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求格式错误" }, { status: 400 });
  }

  try {
    const updated = await withTransaction(async (client) => {
      const itemRes = await client.query<{
        id: number;
        order_id: number;
        quantity: number;
        canceled_quantity: number;
        status: string;
      }>(
        `SELECT oi.id, oi.order_id, oi.quantity, oi.canceled_quantity, o.status
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
         WHERE oi.id = $1 AND oi.order_id = $2
         FOR UPDATE`,
        [iId, oId]
      );

      if (itemRes.rows.length === 0) {
        throw { status: 404, message: "未找到该订单菜品明细" };
      }

      const row = itemRes.rows[0];
      if (row.status !== "OPEN") {
        throw { status: 400, message: "仅进行中的订单支持退菜或删减" };
      }

      let nextCanceled = row.canceled_quantity;
      if (typeof body.canceledQuantity === "number") {
        nextCanceled = Math.floor(body.canceledQuantity);
      } else if (typeof body.cancelDelta === "number") {
        nextCanceled = row.canceled_quantity + Math.floor(body.cancelDelta);
      } else {
        nextCanceled = row.canceled_quantity + 1;
      }

      if (nextCanceled < 0 || nextCanceled > row.quantity) {
        throw { status: 400, message: "退菜数量超出有效范围" };
      }

      await client.query(
        `UPDATE order_items SET canceled_quantity = $1 WHERE id = $2`,
        [nextCanceled, iId]
      );

      // 重算订单总金额与有效菜品数
      const sumRes = await client.query<{
        total_cents: string;
        active_qty: string;
      }>(
        `SELECT COALESCE(SUM(subtotal_cents), 0)::text AS total_cents,
                COALESCE(SUM(quantity - canceled_quantity), 0)::text AS active_qty
         FROM order_items
         WHERE order_id = $1`,
        [oId]
      );

      const totalCents = Number(sumRes.rows[0]?.total_cents ?? 0);
      const activeQty = Number(sumRes.rows[0]?.active_qty ?? 0);
      const nextStatus = activeQty === 0 ? "CANCELLED" : "OPEN";

      await client.query(
        `UPDATE orders SET total_cents = $1, status = $2 WHERE id = $3`,
        [totalCents, nextStatus, oId]
      );

      return { orderId: oId, itemId: iId, canceledQuantity: nextCanceled, totalCents, status: nextStatus };
    });

    return NextResponse.json(updated);
  } catch (err) {
    if (typeof err === "object" && err !== null && "status" in err && "message" in err) {
      const e = err as { status: number; message: string };
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    console.error("Failed to cancel order item:", err);
    return NextResponse.json({ error: "退菜操作失败" }, { status: 500 });
  }
}

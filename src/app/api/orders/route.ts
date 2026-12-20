import { NextRequest, NextResponse } from "next/server";
import { withTransaction } from "@/lib/db";
import { generateOrderNo } from "@/lib/format";
import type { Dish, DishSpecGroup, SelectedSpec } from "@/types";

interface IncomingOrderItem {
  dishId: number;
  quantity: number;
  selectedSpecs?: Array<{ name: string; option: string }>;
}

export async function POST(request: NextRequest) {
  let body: {
    tableId?: number;
    items?: IncomingOrderItem[];
    note?: string;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求数据格式错误" }, { status: 400 });
  }

  const tableId = Number(body.tableId);
  if (!Number.isInteger(tableId) || tableId <= 0) {
    return NextResponse.json({ error: "桌号无效" }, { status: 400 });
  }

  const rawItems = Array.isArray(body.items) ? body.items : [];
  if (rawItems.length === 0) {
    return NextResponse.json({ error: "购物车为空，请先选择菜品" }, { status: 400 });
  }

  const note = typeof body.note === "string" ? body.note.trim().slice(0, 300) : "";

  try {
    const createdOrder = await withTransaction(async (client) => {
      // 1. 核对桌台
      const tableRes = await client.query<{ id: number; name: string }>(
        `SELECT id, name FROM dining_tables WHERE id = $1 AND is_active = TRUE LIMIT 1`,
        [tableId]
      );
      if (tableRes.rows.length === 0) {
        throw { status: 404, message: "该桌台不存在或已停用" };
      }
      const table = tableRes.rows[0];

      // 2. 批量查询所点菜品并核对价格与估清状态
      const dishIds = Array.from(
        new Set(rawItems.map((i) => Number(i.dishId)).filter((n) => n > 0))
      );
      const dishRes = await client.query<Dish>(
        `SELECT id, name, price_cents, specs, is_sold_out, is_active
         FROM dishes
         WHERE id = ANY($1::int[])`,
        [dishIds]
      );
      const dishMap = new Map<number, Dish>();
      for (const d of dishRes.rows) {
        dishMap.set(d.id, d);
      }

      const soldOutNames: string[] = [];
      const preparedItems: Array<{
        dishId: number;
        dishName: string;
        unitPriceCents: number;
        selectedSpecs: SelectedSpec[];
        quantity: number;
      }> = [];

      for (const item of rawItems) {
        const dId = Number(item.dishId);
        const qty = Number(item.quantity);
        if (!Number.isInteger(qty) || qty <= 0 || qty > 99) {
          throw { status: 400, message: "菜品数量不合法" };
        }
        const dish = dishMap.get(dId);
        if (!dish || !dish.is_active) {
          throw { status: 400, message: "订单中包含已下架的菜品，请刷新菜单重试" };
        }
        if (dish.is_sold_out) {
          soldOutNames.push(dish.name);
          continue;
        }

        // 服务端重算规格加价
        const specGroups: DishSpecGroup[] = Array.isArray(dish.specs)
          ? dish.specs
          : [];
        const resolvedSpecs: SelectedSpec[] = [];
        let deltaCents = 0;

        for (const group of specGroups) {
          const matchedInput = item.selectedSpecs?.find(
            (s) => s.name === group.name
          );
          const matchedOption =
            group.options.find((o) => o.label === matchedInput?.option) ??
            (group.required ? group.options[0] : undefined);

          if (matchedOption) {
            deltaCents += Number(matchedOption.priceDeltaCents) || 0;
            resolvedSpecs.push({
              name: group.name,
              option: matchedOption.label,
              priceDeltaCents: Number(matchedOption.priceDeltaCents) || 0,
            });
          }
        }

        preparedItems.push({
          dishId: dish.id,
          dishName: dish.name,
          unitPriceCents: Math.max(0, dish.price_cents + deltaCents),
          selectedSpecs: resolvedSpecs,
          quantity: qty,
        });
      }

      if (soldOutNames.length > 0) {
        throw {
          status: 409,
          message: `以下菜品刚刚已估清（售罄）：${soldOutNames.join("、")}，请从购物车移除后重新下单`,
        };
      }

      // 3. 判断是否为餐中加菜（该桌是否已有未结账订单）
      const openCheck = await client.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt FROM orders WHERE table_id = $1 AND status = 'OPEN'`,
        [table.id]
      );
      const isAddon = Number(openCheck.rows[0]?.cnt ?? 0) > 0;

      const totalCents = preparedItems.reduce(
        (sum, it) => sum + it.unitPriceCents * it.quantity,
        0
      );

      // 4. 创建订单主表
      const orderNo = generateOrderNo();
      const orderRes = await client.query<{
        id: number;
        order_no: string;
        is_addon: boolean;
        total_cents: number;
        created_at: string;
      }>(
        `INSERT INTO orders (
           order_no, table_id, table_name_snapshot, is_addon, status, note, total_cents
         )
         VALUES ($1, $2, $3, $4, 'OPEN', $5, $6)
         RETURNING id, order_no, is_addon, total_cents, created_at`,
        [orderNo, table.id, table.name, isAddon, note, totalCents]
      );
      const order = orderRes.rows[0];

      // 5. 创建订单明细
      for (const it of preparedItems) {
        await client.query(
          `INSERT INTO order_items (
             order_id, dish_id, dish_name_snapshot, unit_price_cents, selected_specs, quantity
           )
           VALUES ($1, $2, $3, $4, $5::jsonb, $6)`,
          [
            order.id,
            it.dishId,
            it.dishName,
            it.unitPriceCents,
            JSON.stringify(it.selectedSpecs),
            it.quantity,
          ]
        );
      }

      return {
        id: Number(order.id),
        orderNo: order.order_no,
        isAddon: order.is_addon,
        totalCents: order.total_cents,
        createdAt: order.created_at,
      };
    });

    return NextResponse.json(createdOrder, { status: 201 });
  } catch (err) {
    if (
      typeof err === "object" &&
      err !== null &&
      "status" in err &&
      "message" in err
    ) {
      const e = err as { status: number; message: string };
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    console.error("Failed to create order:", err);
    return NextResponse.json({ error: "提交订单失败，请稍后重试" }, { status: 500 });
  }
}

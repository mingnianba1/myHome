"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  PlusCircle,
  RefreshCw,
  QrCode,
  Clock,
  ReceiptText,
} from "lucide-react";
import type { DiningTable, Order } from "@/types";
import {
  formatDateTime,
  formatPrice,
  formatSelectedSpecs,
} from "@/lib/format";

interface TableOrdersClientProps {
  table: DiningTable;
  initialOrders: Order[];
  justOrdered: boolean;
}

export function TableOrdersClient({
  table,
  initialOrders,
  justOrdered,
}: TableOrdersClientProps) {
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [refreshing, setRefreshing] = useState(false);

  const grandTotalCents = orders.reduce((sum, o) => sum + o.total_cents, 0);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const res = await fetch(`/api/tables/${table.id}/orders`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders ?? []);
      }
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="min-h-screen max-w-lg mx-auto bg-[#faf8f5] pb-28">
      {/* 顶部栏 */}
      <header className="sticky top-0 z-20 bg-red-700 text-white px-4 py-3.5 shadow-md flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-0.5 rounded-lg bg-amber-400 text-zinc-950 text-base font-extrabold">
            {table.name}
          </span>
          <h1 className="text-lg font-extrabold">本桌已点订单</h1>
        </div>
        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/15 text-sm font-bold active:scale-95"
        >
          <RefreshCw
            className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`}
          />
          刷新
        </button>
      </header>

      <main className="p-4 space-y-4">
        {/* 下单成功横幅 */}
        {justOrdered && (
          <div className="rounded-2xl bg-emerald-50 border-2 border-emerald-500 p-4 flex items-center gap-3 text-emerald-950">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0" />
            <div>
              <div className="text-base font-extrabold">
                下单成功，已通知后厨准备！
              </div>
              <div className="text-xs text-emerald-800 mt-0.5">
                如需加菜可随时点击下方“继续加菜”按钮
              </div>
            </div>
          </div>
        )}

        {/* 合计卡片 */}
        <div className="rounded-3xl bg-white border border-zinc-200 p-5 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-sm font-bold text-zinc-500">
              本桌未结账合计（共 {orders.length} 笔）
            </div>
            <div className="text-3xl font-extrabold text-red-700 mt-1">
              {formatPrice(grandTotalCents)}
            </div>
          </div>
          <Link
            href={`/m/${table.id}`}
            className="h-12 px-5 rounded-2xl bg-red-700 text-white text-base font-extrabold inline-flex items-center gap-1.5 shadow-sm active:scale-95 transition"
          >
            <PlusCircle className="w-5 h-5" />
            继续加菜
          </Link>
        </div>

        {/* 线下结账醒目提示 */}
        <div className="rounded-2xl bg-amber-50 border-2 border-amber-300 p-4 flex items-start gap-3">
          <QrCode className="w-7 h-7 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="text-base font-extrabold text-amber-950">
              结账说明（无需线上付款）
            </div>
            <p className="text-sm text-amber-900 leading-relaxed font-medium">
              用餐完毕后，请直接到<strong>前台报桌号「{table.name}」</strong>或<strong>扫描桌面静态收款码</strong>完成结账。
            </p>
          </div>
        </div>

        {/* 订单列表 */}
        {orders.length === 0 ? (
          <div className="rounded-3xl bg-white border border-zinc-200 p-10 text-center space-y-4">
            <ReceiptText className="w-12 h-12 mx-auto text-zinc-300" />
            <div className="text-base font-bold text-zinc-600">
              本桌目前暂无未结账订单
            </div>
            <Link
              href={`/m/${table.id}`}
              className="inline-flex items-center justify-center h-12 px-6 rounded-2xl bg-red-700 text-white font-extrabold"
            >
              去点菜
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order, idx) => (
              <section
                key={order.id}
                className="rounded-3xl bg-white border border-zinc-200 overflow-hidden shadow-xs"
              >
                <div className="px-4 py-3 bg-zinc-50 border-b border-zinc-200 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-lg text-xs font-extrabold ${
                        order.is_addon
                          ? "bg-orange-100 text-orange-800 border border-orange-300"
                          : "bg-red-700 text-white"
                      }`}
                    >
                      {order.is_addon ? `餐中加菜 #${idx + 1}` : "首单"}
                    </span>
                    <span className="text-xs font-mono text-zinc-500">
                      {order.order_no}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs text-zinc-500">
                    <Clock className="w-3.5 h-3.5" />
                    {formatDateTime(order.created_at)}
                  </span>
                </div>

                <div className="p-4 divide-y divide-zinc-100">
                  {order.items.map((item) => {
                    const activeQty = item.quantity - item.canceled_quantity;
                    const specText = formatSelectedSpecs(item.selected_specs);
                    return (
                      <div
                        key={item.id}
                        className="py-2.5 flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`text-base font-bold ${
                                activeQty === 0
                                  ? "line-through text-zinc-400"
                                  : "text-zinc-900"
                              }`}
                            >
                              {item.dish_name_snapshot}
                            </span>
                            {item.canceled_quantity > 0 && (
                              <span className="text-xs font-bold px-1.5 py-0.5 rounded bg-zinc-200 text-zinc-600">
                                已退 {item.canceled_quantity} 份
                              </span>
                            )}
                          </div>
                          {specText && (
                            <div className="text-xs text-zinc-500 mt-0.5">
                              规格：{specText}
                            </div>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-sm font-bold text-zinc-700">
                            ×{activeQty}
                          </div>
                          <div className="text-base font-extrabold text-zinc-900">
                            {formatPrice(item.subtotal_cents)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {order.note && (
                  <div className="mx-4 mb-3 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-950 font-medium">
                    备注：{order.note}
                  </div>
                )}

                <div className="px-4 py-3 bg-zinc-50 border-t border-zinc-100 flex items-center justify-between">
                  <span className="text-sm font-bold text-zinc-600">本单小计</span>
                  <span className="text-lg font-extrabold text-red-700">
                    {formatPrice(order.total_cents)}
                  </span>
                </div>
              </section>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

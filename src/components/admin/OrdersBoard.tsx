"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  BellOff,
  RefreshCw,
  CheckCircle2,
  Clock,
  MinusCircle,
  Volume2,
  History,
  ClipboardList,
} from "lucide-react";
import type { Order } from "@/types";
import {
  formatDateTime,
  formatPrice,
  formatSelectedSpecs,
} from "@/lib/format";
import { playNewOrderChime } from "@/lib/sound";

interface OrdersBoardProps {
  initialOrders: Order[];
}

export function OrdersBoard({ initialOrders }: OrdersBoardProps) {
  const [tab, setTab] = useState<"OPEN" | "COMPLETED">("OPEN");
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [newOrderBanner, setNewOrderBanner] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string>(() =>
    new Date().toLocaleTimeString("zh-CN", { hour12: false })
  );

  const latestIdRef = useRef<number>(
    initialOrders.length > 0 ? Math.max(...initialOrders.map((o) => o.id)) : 0
  );

  const fetchOrders = useCallback(
    async (targetTab: "OPEN" | "COMPLETED", isPoll = false) => {
      if (!isPoll) setLoading(true);
      try {
        const res = await fetch(`/api/admin/orders?status=${targetTab}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = await res.json();
        const nextOrders: Order[] = data.orders ?? [];
        const nextLatestId: number = data.latestOrderId ?? 0;

        if (
          targetTab === "OPEN" &&
          isPoll &&
          nextLatestId > latestIdRef.current
        ) {
          const newest = nextOrders.find((o) => o.id === nextLatestId);
          setNewOrderBanner(
            newest
              ? `收到新订单：${newest.table_name_snapshot}${
                  newest.is_addon ? "（加菜）" : "（首单）"
                } · ${formatPrice(newest.total_cents)}`
              : "收到新订单，请及时查看！"
          );
          if (soundEnabled) {
            playNewOrderChime();
          }
        }

        if (targetTab === "OPEN") {
          latestIdRef.current = Math.max(latestIdRef.current, nextLatestId);
        }

        setOrders(nextOrders);
        setLastUpdated(
          new Date().toLocaleTimeString("zh-CN", { hour12: false })
        );
      } finally {
        if (!isPoll) setLoading(false);
      }
    },
    [soundEnabled]
  );

  // 每 10 秒自动轮询进行中订单
  useEffect(() => {
    if (tab !== "OPEN") return;
    const timer = setInterval(() => {
      fetchOrders("OPEN", true);
    }, 10_000);
    return () => clearInterval(timer);
  }, [tab, fetchOrders]);

  // 切换 Tab 时立即拉取
  const switchTab = (next: "OPEN" | "COMPLETED") => {
    setTab(next);
    fetchOrders(next, false);
  };

  // 按桌号分组展示进行中订单，方便店员一眼看清整桌账单并一键结账清台
  const groupedByTable = useMemo(() => {
    const map = new Map<
      number,
      {
        tableId: number;
        tableName: string;
        orders: Order[];
        grandTotalCents: number;
        latestCreatedAt: string;
      }
    >();

    for (const o of orders) {
      const existing = map.get(o.table_id);
      if (!existing) {
        map.set(o.table_id, {
          tableId: o.table_id,
          tableName: o.table_name_snapshot,
          orders: [o],
          grandTotalCents: o.total_cents,
          latestCreatedAt: o.created_at,
        });
      } else {
        existing.orders.push(o);
        existing.grandTotalCents += o.total_cents;
        if (o.created_at > existing.latestCreatedAt) {
          existing.latestCreatedAt = o.created_at;
        }
      }
    }

    return Array.from(map.values()).sort((a, b) =>
      b.latestCreatedAt.localeCompare(a.latestCreatedAt)
    );
  }, [orders]);

  const handleCancelOneDish = async (
    orderId: number,
    itemId: number,
    dishName: string
  ) => {
    if (!window.confirm(`确认将「${dishName}」退菜 1 份吗？`)) return;
    const key = `cancel-${itemId}`;
    setBusyKey(key);
    try {
      const res = await fetch(
        `/api/admin/orders/${orderId}/items/${itemId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ cancelDelta: 1 }),
        }
      );
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        alert(data?.error || "退菜失败");
        return;
      }
      await fetchOrders(tab, false);
    } finally {
      setBusyKey(null);
    }
  };

  const handleSettleTable = async (
    tableId: number,
    tableName: string,
    grandTotalCents: number
  ) => {
    if (
      !window.confirm(
        `确认「${tableName}」已线下收款 ${formatPrice(
          grandTotalCents
        )} 并结账清台吗？清台后该桌所有进行中订单将归档为已完成。`
      )
    ) {
      return;
    }

    const key = `settle-${tableId}`;
    setBusyKey(key);
    try {
      const res = await fetch(`/api/admin/tables/${tableId}/settle`, {
        method: "POST",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        alert(data?.error || "清台失败");
        return;
      }
      await fetchOrders("OPEN", false);
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* 顶部控制栏 */}
      <div className="bg-white rounded-2xl border border-zinc-200 p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => switchTab("OPEN")}
              className={`h-11 px-4 rounded-xl text-sm font-extrabold inline-flex items-center gap-1.5 transition ${
                tab === "OPEN"
                  ? "bg-red-700 text-white"
                  : "bg-zinc-100 text-zinc-700"
              }`}
            >
              <ClipboardList className="w-4 h-4" />
              进行中 ({tab === "OPEN" ? orders.length : "查看"})
            </button>
            <button
              type="button"
              onClick={() => switchTab("COMPLETED")}
              className={`h-11 px-4 rounded-xl text-sm font-extrabold inline-flex items-center gap-1.5 transition ${
                tab === "COMPLETED"
                  ? "bg-zinc-900 text-white"
                  : "bg-zinc-100 text-zinc-700"
              }`}
            >
              <History className="w-4 h-4" />
              已结账记录
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) playNewOrderChime();
              }}
              className={`h-10 px-3 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 border ${
                soundEnabled
                  ? "bg-emerald-50 border-emerald-400 text-emerald-800"
                  : "bg-zinc-100 border-zinc-300 text-zinc-500"
              }`}
            >
              {soundEnabled ? (
                <Bell className="w-4 h-4" />
              ) : (
                <BellOff className="w-4 h-4" />
              )}
              {soundEnabled ? "提示音已开" : "提示音已关"}
            </button>

            <button
              type="button"
              onClick={() => playNewOrderChime()}
              className="h-10 px-3 rounded-xl text-xs font-bold bg-zinc-100 text-zinc-700 inline-flex items-center gap-1"
              title="测试提示音并激活手机音频"
            >
              <Volume2 className="w-4 h-4" />
              试听
            </button>

            <button
              type="button"
              onClick={() => fetchOrders(tab, false)}
              disabled={loading}
              className="h-10 px-3 rounded-xl text-xs font-extrabold bg-zinc-900 text-white inline-flex items-center gap-1"
            >
              <RefreshCw
                className={`w-4 h-4 ${loading ? "animate-spin" : ""}`}
              />
              刷新
            </button>
          </div>
        </div>

        <div className="text-xs text-zinc-500 flex items-center justify-between">
          <span>每 10 秒自动刷新接单 · 建议点一次“试听”激活手机提示音</span>
          <span>最近更新：{lastUpdated}</span>
        </div>
      </div>

      {/* 新订单强提醒条 */}
      {newOrderBanner && (
        <div className="rounded-2xl bg-amber-400 border-2 border-red-700 p-4 flex items-center justify-between gap-3 shadow-md animate-pulse">
          <div className="flex items-center gap-2.5 text-zinc-950 font-extrabold text-base">
            <Bell className="w-6 h-6 text-red-700 shrink-0" />
            <span>{newOrderBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setNewOrderBanner(null)}
            className="px-3 py-1.5 rounded-xl bg-zinc-900 text-white text-xs font-bold shrink-0"
          >
            知道了
          </button>
        </div>
      )}

      {/* 订单展示区域 */}
      {orders.length === 0 ? (
        <div className="bg-white rounded-3xl border border-zinc-200 p-12 text-center space-y-2">
          <ClipboardList className="w-12 h-12 mx-auto text-zinc-300" />
          <div className="text-base font-bold text-zinc-600">
            {tab === "OPEN" ? "当前暂无进行中的订单" : "暂无已结账历史订单"}
          </div>
          {tab === "OPEN" && (
            <p className="text-xs text-zinc-400">
              顾客扫码下单后将自动出现在这里并发出提示音
            </p>
          )}
        </div>
      ) : tab === "OPEN" ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {groupedByTable.map((group) => (
            <section
              key={group.tableId}
              className="bg-white rounded-3xl border-2 border-zinc-200 shadow-xs overflow-hidden flex flex-col"
            >
              {/* 桌台大抬头 */}
              <div className="px-4 py-3.5 bg-zinc-900 text-white flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="px-3 py-1 rounded-xl bg-amber-400 text-zinc-950 text-lg font-extrabold">
                    {group.tableName}
                  </span>
                  <span className="text-xs text-zinc-300">
                    共 {group.orders.length} 笔未结
                  </span>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-zinc-400">整桌应收</div>
                  <div className="text-2xl font-extrabold text-amber-300 leading-none">
                    {formatPrice(group.grandTotalCents)}
                  </div>
                </div>
              </div>

              {/* 该桌所有未结账订单 */}
              <div className="p-4 space-y-4 flex-1">
                {group.orders
                  .slice()
                  .reverse()
                  .map((order) => (
                    <div
                      key={order.id}
                      className="rounded-2xl border border-zinc-200 overflow-hidden"
                    >
                      <div className="px-3.5 py-2 bg-zinc-50 border-b border-zinc-200 flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded font-extrabold ${
                              order.is_addon
                                ? "bg-orange-100 text-orange-800"
                                : "bg-red-700 text-white"
                            }`}
                          >
                            {order.is_addon ? "餐中加菜" : "首单"}
                          </span>
                          <span className="font-mono text-zinc-500">
                            {order.order_no}
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1 text-zinc-500">
                          <Clock className="w-3.5 h-3.5" />
                          {formatDateTime(order.created_at)}
                        </span>
                      </div>

                      {order.note && (
                        <div className="px-3.5 py-2 bg-amber-50 border-b border-amber-200 text-sm font-extrabold text-amber-950">
                          顾客备注：{order.note}
                        </div>
                      )}

                      <div className="divide-y divide-zinc-100 px-3.5">
                        {order.items.map((item) => {
                          const activeQty =
                            item.quantity - item.canceled_quantity;
                          const specText = formatSelectedSpecs(
                            item.selected_specs
                          );
                          const isCanceling = busyKey === `cancel-${item.id}`;
                          return (
                            <div
                              key={item.id}
                              className="py-2.5 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span
                                    className={`text-base font-extrabold ${
                                      activeQty === 0
                                        ? "line-through text-zinc-400"
                                        : "text-zinc-900"
                                    }`}
                                  >
                                    {item.dish_name_snapshot}
                                  </span>
                                  <span className="text-base font-extrabold text-red-700">
                                    ×{activeQty}
                                  </span>
                                  {item.canceled_quantity > 0 && (
                                    <span className="text-xs px-1.5 py-0.5 rounded bg-zinc-200 text-zinc-600 font-bold">
                                      已退{item.canceled_quantity}
                                    </span>
                                  )}
                                </div>
                                {specText && (
                                  <div className="text-xs text-zinc-500">
                                    规格：{specText}
                                  </div>
                                )}
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <span className="text-sm font-bold text-zinc-700">
                                  {formatPrice(item.subtotal_cents)}
                                </span>
                                {activeQty > 0 && (
                                  <button
                                    type="button"
                                    disabled={isCanceling}
                                    onClick={() =>
                                      handleCancelOneDish(
                                        order.id,
                                        item.id,
                                        item.dish_name_snapshot
                                      )
                                    }
                                    className="h-9 px-2.5 rounded-xl bg-red-50 border border-red-300 text-red-700 text-xs font-extrabold inline-flex items-center gap-1 active:scale-95 disabled:opacity-50"
                                  >
                                    <MinusCircle className="w-4 h-4" />
                                    退1份
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
              </div>

              {/* 底部结账清台大按钮 */}
              <div className="p-4 pt-0">
                <button
                  type="button"
                  disabled={busyKey === `settle-${group.tableId}`}
                  onClick={() =>
                    handleSettleTable(
                      group.tableId,
                      group.tableName,
                      group.grandTotalCents
                    )
                  }
                  className="w-full h-13 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white text-lg font-extrabold flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] disabled:opacity-50 transition"
                >
                  <CheckCircle2 className="w-6 h-6" />
                  结账清台（应收 {formatPrice(group.grandTotalCents)}）
                </button>
              </div>
            </section>
          ))}
        </div>
      ) : (
        /* 已结账历史记录 */
        <div className="space-y-3">
          {orders.map((order) => (
            <div
              key={order.id}
              className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-lg bg-zinc-900 text-white text-sm font-bold">
                    {order.table_name_snapshot}
                  </span>
                  <span className="text-xs font-mono text-zinc-500">
                    {order.order_no}
                  </span>
                </div>
                <span className="text-lg font-extrabold text-zinc-900">
                  {formatPrice(order.total_cents)}
                </span>
              </div>
              <div className="text-xs text-zinc-500 flex flex-wrap gap-3">
                <span>下单：{formatDateTime(order.created_at)}</span>
                {order.completed_at && (
                  <span>清台：{formatDateTime(order.completed_at)}</span>
                )}
              </div>
              <div className="text-sm text-zinc-700">
                {order.items
                  .filter((i) => i.quantity - i.canceled_quantity > 0)
                  .map(
                    (i) =>
                      `${i.dish_name_snapshot}×${i.quantity - i.canceled_quantity}`
                  )
                  .join("、")}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import { ShoppingBag, Minus, Plus, Trash2, X, Loader2 } from "lucide-react";
import { QUICK_ORDER_NOTES, type CartItem } from "@/types";
import { formatPrice, formatSelectedSpecs } from "@/lib/format";

interface CartBarProps {
  cart: CartItem[];
  tableName: string;
  onUpdateQty: (cartKey: string, delta: number) => void;
  onClearCart: () => void;
  onSubmitOrder: (note: string) => Promise<void>;
  isSubmitting: boolean;
  submitError: string | null;
}

export function CartBar({
  cart,
  tableName,
  onUpdateQty,
  onClearCart,
  onSubmitOrder,
  isSubmitting,
  submitError,
}: CartBarProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [note, setNote] = useState("");

  const totalCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const totalCents = cart.reduce(
    (sum, item) => sum + item.unitPriceCents * item.quantity,
    0
  );

  const toggleQuickTag = (tag: string) => {
    setNote((prev) => {
      const parts = prev
        .split(/[，,、\s]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (parts.includes(tag)) {
        return parts.filter((p) => p !== tag).join("、");
      }
      return [...parts, tag].join("、");
    });
  };

  return (
    <>
      {/* 展开的购物车抽屉 */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/55 flex items-end justify-center"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="w-full max-w-lg max-h-[82vh] bg-white rounded-t-3xl flex flex-col overflow-hidden shadow-2xl pb-20"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 头部 */}
            <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between bg-zinc-50">
              <div>
                <h3 className="text-lg font-extrabold text-zinc-900">
                  已选菜品（{totalCount}份）
                </h3>
                <p className="text-xs text-zinc-500">当前桌号：{tableName}</p>
              </div>
              <div className="flex items-center gap-3">
                {cart.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onClearCart();
                      setDrawerOpen(false);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-bold text-zinc-500 px-2.5 py-1.5 rounded-lg hover:bg-zinc-200"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    清空
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="收起购物车"
                  className="w-9 h-9 rounded-full bg-zinc-200 text-zinc-800 flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* 菜品明细 + 整单备注 */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {cart.length === 0 ? (
                <p className="text-center text-zinc-500 py-8">
                  购物车还是空的，去选几道爱吃的菜吧
                </p>
              ) : (
                <>
                  <div className="divide-y divide-zinc-100">
                    {cart.map((item) => {
                      const specText = formatSelectedSpecs(item.selectedSpecs);
                      return (
                        <div
                          key={item.cartKey}
                          className="py-3 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-base font-bold text-zinc-900">
                              {item.name}
                            </div>
                            {specText && (
                              <div className="text-xs text-zinc-500 mt-0.5">
                                规格：{specText}
                              </div>
                            )}
                            <div className="text-sm font-extrabold text-red-700 mt-1">
                              {formatPrice(item.unitPriceCents * item.quantity)}
                              <span className="text-xs font-normal text-zinc-400 ml-1">
                                ({formatPrice(item.unitPriceCents)}/{item.unit})
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.cartKey, -1)}
                              className="w-9 h-9 rounded-full border-2 border-red-700 text-red-700 flex items-center justify-center active:scale-95"
                              aria-label={`减少 ${item.name}`}
                            >
                              <Minus className="w-4 h-4 stroke-[3]" />
                            </button>
                            <span className="w-6 text-center text-base font-extrabold">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.cartKey, 1)}
                              className="w-9 h-9 rounded-full bg-red-700 text-white flex items-center justify-center active:scale-95"
                              aria-label={`增加 ${item.name}`}
                            >
                              <Plus className="w-4 h-4 stroke-[3]" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* 整单备注 & 快捷标签 */}
                  <div className="pt-3 border-t border-zinc-200 space-y-2.5">
                    <div className="text-sm font-extrabold text-zinc-900">
                      整单口味备注（选填）
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {QUICK_ORDER_NOTES.map((tag) => {
                        const active = note.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => toggleQuickTag(tag)}
                            className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                              active
                                ? "bg-red-700 text-white border-red-700"
                                : "bg-zinc-50 text-zinc-700 border-zinc-300"
                            }`}
                          >
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                    <textarea
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="还有其他忌口或要求？可在这里直接输入..."
                      rows={2}
                      maxLength={300}
                      className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm focus:outline-none focus:border-red-700"
                    />
                  </div>

                  {submitError && (
                    <div className="rounded-xl bg-red-50 border border-red-300 p-3 text-sm font-bold text-red-800">
                      {submitError}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 底部固定购物车栏 */}
      <div className="fixed bottom-0 inset-x-0 z-50 bg-white/95 backdrop-blur-md border-t border-zinc-200 shadow-[0_-4px_16px_rgba(0,0,0,0.08)]">
        <div className="max-w-lg mx-auto px-3 py-2.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              if (totalCount > 0) setDrawerOpen((v) => !v);
            }}
            className="flex items-center gap-3 flex-1 min-w-0 text-left"
          >
            <div className="relative w-12 h-12 rounded-2xl bg-zinc-900 text-amber-300 flex items-center justify-center shrink-0">
              <ShoppingBag className="w-6 h-6" />
              {totalCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-6 h-6 px-1.5 rounded-full bg-red-600 text-white text-xs font-extrabold flex items-center justify-center border-2 border-white">
                  {totalCount}
                </span>
              )}
            </div>
            <div className="min-w-0">
              {totalCount > 0 ? (
                <>
                  <div className="text-xl font-extrabold text-red-700 leading-tight">
                    {formatPrice(totalCents)}
                  </div>
                  <div className="text-xs text-zinc-500">
                    {drawerOpen ? "点击收起明细" : "点击查看明细与备注"}
                  </div>
                </>
              ) : (
                <div className="text-sm font-bold text-zinc-500">
                  暂未点菜，请挑选菜品
                </div>
              )}
            </div>
          </button>

          {drawerOpen ? (
            <button
              type="button"
              disabled={totalCount === 0 || isSubmitting}
              onClick={() => onSubmitOrder(note)}
              className="h-12 px-6 rounded-2xl bg-red-700 text-white text-base font-extrabold shadow-md disabled:opacity-50 flex items-center gap-2 shrink-0 active:scale-95 transition"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {isSubmitting ? "下单中..." : "确认下单"}
            </button>
          ) : (
            <button
              type="button"
              disabled={totalCount === 0}
              onClick={() => setDrawerOpen(true)}
              className="h-12 px-6 rounded-2xl bg-red-700 text-white text-base font-extrabold shadow-md disabled:bg-zinc-300 disabled:text-zinc-500 shrink-0 active:scale-95 transition"
            >
              去下单
            </button>
          )}
        </div>
      </div>
    </>
  );
}

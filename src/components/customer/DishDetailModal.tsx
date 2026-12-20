"use client";

import { useEffect, useMemo, useState } from "react";
import { X, Minus, Plus, Info } from "lucide-react";
import type { Dish, SelectedSpec } from "@/types";
import { formatPrice } from "@/lib/format";
import { DishBadges } from "./DishBadges";

interface DishDetailModalProps {
  dish: Dish | null;
  onClose: () => void;
  onAddToCart: (
    dish: Dish,
    selectedSpecs: SelectedSpec[],
    quantity: number
  ) => void;
}

export function DishDetailModal({
  dish,
  onClose,
  onAddToCart,
}: DishDetailModalProps) {
  const [selectedMap, setSelectedMap] = useState<Record<string, string>>({});
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (!dish) return;
    const init: Record<string, string> = {};
    for (const group of dish.specs ?? []) {
      if (group.options.length > 0) {
        init[group.name] = group.options[0].label;
      }
    }
    setSelectedMap(init);
    setQuantity(1);
  }, [dish]);

  const resolvedSpecs = useMemo<SelectedSpec[]>(() => {
    if (!dish) return [];
    const list: SelectedSpec[] = [];
    for (const group of dish.specs ?? []) {
      const chosen = selectedMap[group.name];
      const opt =
        group.options.find((o) => o.label === chosen) ?? group.options[0];
      if (opt) {
        list.push({
          name: group.name,
          option: opt.label,
          priceDeltaCents: opt.priceDeltaCents || 0,
        });
      }
    }
    return list;
  }, [dish, selectedMap]);

  if (!dish) return null;

  const deltaCents = resolvedSpecs.reduce(
    (sum, s) => sum + s.priceDeltaCents,
    0
  );
  const unitPriceCents = dish.price_cents + deltaCents;
  const totalPriceCents = unitPriceCents * quantity;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] bg-white rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 顶部高清大图 */}
        <div className="relative h-60 sm:h-64 w-full bg-zinc-100 shrink-0">
          <img
            src={dish.image_url || "/demo/signature-dish.svg"}
            alt={dish.name}
            className="w-full h-full object-cover"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭弹窗"
            className="absolute top-3 right-3 w-10 h-10 rounded-full bg-black/60 text-white flex items-center justify-center active:scale-95"
          >
            <X className="w-6 h-6" />
          </button>
          <div className="absolute bottom-3 left-3">
            <DishBadges dish={dish} />
          </div>
          {dish.is_sold_out && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
              <span className="px-5 py-2 rounded-full bg-zinc-900 text-white text-base font-bold">
                今日已估清（暂不可点）
              </span>
            </div>
          )}
        </div>

        {/* 滚动详情内容 */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <div>
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-2xl font-extrabold text-zinc-900 leading-snug">
                {dish.name}
              </h2>
              <div className="text-right shrink-0">
                <div className="text-2xl font-extrabold text-red-700">
                  {formatPrice(unitPriceCents)}
                </div>
                <div className="text-xs text-zinc-500">/{dish.unit}</div>
              </div>
            </div>
          </div>

          {/* 完整菜品简介 */}
          <div className="rounded-2xl bg-amber-50/80 border border-amber-200/80 p-4">
            <div className="flex items-center gap-1.5 text-sm font-bold text-amber-950 mb-1.5">
              <Info className="w-4 h-4 text-amber-700" />
              菜品简介 · 特色推荐
            </div>
            <p className="text-[15px] leading-relaxed text-zinc-800 whitespace-pre-line">
              {dish.description || "现点现做，地道家常风味。"}
            </p>
          </div>

          {/* 规格选择 */}
          {Array.isArray(dish.specs) && dish.specs.length > 0 && (
            <div className="space-y-4">
              {dish.specs.map((group) => (
                <div key={group.name}>
                  <div className="text-sm font-bold text-zinc-800 mb-2">
                    选择{group.name}
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    {group.options.map((opt) => {
                      const active = selectedMap[group.name] === opt.label;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() =>
                            setSelectedMap((prev) => ({
                              ...prev,
                              [group.name]: opt.label,
                            }))
                          }
                          className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold border-2 transition ${
                            active
                              ? "border-red-700 bg-red-50 text-red-800"
                              : "border-zinc-200 bg-white text-zinc-700"
                          }`}
                        >
                          {opt.label}
                          {opt.priceDeltaCents > 0 && (
                            <span className="ml-1 text-red-700">
                              +{formatPrice(opt.priceDeltaCents)}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 底部操作区 */}
        <div className="p-4 border-t border-zinc-200 bg-white flex items-center justify-between gap-3 shrink-0">
          {dish.is_sold_out ? (
            <button
              type="button"
              disabled
              className="w-full h-13 rounded-2xl bg-zinc-300 text-zinc-600 text-lg font-bold cursor-not-allowed"
            >
              该菜品已估清
            </button>
          ) : (
            <>
              <div className="flex items-center gap-2 bg-zinc-100 rounded-xl p-1">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="w-10 h-10 rounded-lg bg-white text-zinc-900 flex items-center justify-center shadow-xs active:scale-95"
                  aria-label="减少份数"
                >
                  <Minus className="w-5 h-5" />
                </button>
                <span className="w-8 text-center text-lg font-extrabold">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                  className="w-10 h-10 rounded-lg bg-white text-zinc-900 flex items-center justify-center shadow-xs active:scale-95"
                  aria-label="增加份数"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  onAddToCart(dish, resolvedSpecs, quantity);
                  onClose();
                }}
                className="flex-1 h-12 rounded-2xl bg-red-700 text-white text-lg font-extrabold shadow-md active:scale-[0.98] transition"
              >
                加入购物车 · {formatPrice(totalPriceCents)}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

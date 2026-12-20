"use client";

import { Plus, Flame, Sparkles } from "lucide-react";
import type { Dish } from "@/types";
import { formatPrice } from "@/lib/format";
import { DishBadges } from "./DishBadges";

interface FeaturedStripProps {
  dishes: Dish[];
  onOpenDetail: (dish: Dish) => void;
  onQuickAdd: (dish: Dish) => void;
}

export function FeaturedStrip({
  dishes,
  onOpenDetail,
  onQuickAdd,
}: FeaturedStripProps) {
  if (dishes.length === 0) return null;

  return (
    <section className="bg-gradient-to-b from-red-50/90 to-[#faf8f5] pt-3 pb-4 border-b border-red-100">
      <div className="px-4 mb-2.5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-700 text-amber-200 text-xs font-bold">
            <Flame className="w-3.5 h-3.5" />
            招牌 · 时令
          </span>
          <h2 className="text-base font-extrabold text-zinc-900">
            店长力荐 · 当季鲜货
          </h2>
        </div>
        <span className="text-xs text-zinc-500 flex items-center gap-0.5">
          <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
          左右滑动
        </span>
      </div>

      <div className="flex gap-3 overflow-x-auto no-scrollbar px-4 pb-1">
        {dishes.map((dish) => {
          const hasSpecs = Array.isArray(dish.specs) && dish.specs.length > 0;
          return (
            <div
              key={dish.id}
              onClick={() => onOpenDetail(dish)}
              className={`shrink-0 w-40 rounded-2xl bg-white border border-zinc-200/90 shadow-xs overflow-hidden flex flex-col cursor-pointer active:scale-[0.98] transition ${
                dish.is_sold_out ? "opacity-60 grayscale" : ""
              }`}
            >
              <div className="relative h-28 w-full bg-zinc-100">
                <img
                  src={dish.image_url || "/demo/signature-dish.svg"}
                  alt={dish.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-1.5 left-1.5 right-1.5">
                  <DishBadges dish={dish} compact />
                </div>
                {dish.is_sold_out && (
                  <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                    <span className="px-2.5 py-1 rounded-full bg-zinc-900/90 text-white text-xs font-bold">
                      已估清
                    </span>
                  </div>
                )}
              </div>

              <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                <h3 className="text-sm font-bold text-zinc-900 leading-snug line-clamp-2">
                  {dish.name}
                </h3>
                <div className="flex items-center justify-between gap-1">
                  <div className="text-red-700 font-extrabold text-base leading-none">
                    {formatPrice(dish.price_cents)}
                    <span className="text-[11px] font-normal text-zinc-500">
                      /{dish.unit}
                    </span>
                  </div>
                  {!dish.is_sold_out && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (hasSpecs) {
                          onOpenDetail(dish);
                        } else {
                          onQuickAdd(dish);
                        }
                      }}
                      className={`shrink-0 flex items-center justify-center rounded-full bg-red-700 text-white font-bold active:scale-95 transition ${
                        hasSpecs ? "px-2.5 h-7 text-xs" : "w-8 h-8"
                      }`}
                      aria-label={`加入 ${dish.name}`}
                    >
                      {hasSpecs ? "选规格" : <Plus className="w-5 h-5" />}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

"use client";

import { Flame, Sparkles } from "lucide-react";
import type { Dish } from "@/types";

export function DishBadges({
  dish,
  compact = false,
}: {
  dish: Pick<Dish, "is_signature" | "is_seasonal" | "seasonal_tag">;
  compact?: boolean;
}) {
  if (!dish.is_signature && !dish.is_seasonal) return null;

  const sizeCls = compact
    ? "px-1.5 py-0.5 text-[11px] gap-0.5"
    : "px-2.5 py-1 text-xs gap-1";

  return (
    <div className="flex flex-wrap items-center gap-1">
      {dish.is_signature && (
        <span
          className={`inline-flex items-center rounded-md font-bold bg-gradient-to-r from-red-700 to-amber-600 text-amber-50 shadow-xs ${sizeCls}`}
        >
          <Flame className={compact ? "w-3 h-3" : "w-3.5 h-3.5"} />
          招牌必点
        </span>
      )}
      {dish.is_seasonal && (
        <span
          className={`inline-flex items-center rounded-md font-bold bg-gradient-to-r from-emerald-700 to-orange-500 text-white shadow-xs ${sizeCls}`}
        >
          <Sparkles className={compact ? "w-3 h-3" : "w-3.5 h-3.5"} />
          {dish.seasonal_tag?.trim() || "季节限定"}
        </span>
      )}
    </div>
  );
}

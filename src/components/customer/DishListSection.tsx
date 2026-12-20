"use client";

import { useMemo, useRef, useState } from "react";
import { Minus, Plus, Flame } from "lucide-react";
import type { Category, CartItem, Dish } from "@/types";
import { formatPrice } from "@/lib/format";
import { DishBadges } from "./DishBadges";

interface DishListSectionProps {
  categories: Category[];
  dishes: Dish[];
  featuredDishes: Dish[];
  cart: CartItem[];
  onOpenDetail: (dish: Dish) => void;
  onQuickAdd: (dish: Dish) => void;
  onDecrementSimpleDish: (dishId: number) => void;
}

export function DishListSection({
  categories,
  dishes,
  featuredDishes,
  cart,
  onOpenDetail,
  onQuickAdd,
  onDecrementSimpleDish,
}: DishListSectionProps) {
  const [activeKey, setActiveKey] = useState<string>(
    featuredDishes.length > 0
      ? "featured"
      : categories[0]
      ? `cat-${categories[0].id}`
      : ""
  );

  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});

  // 统计每道菜在购物车里的总份数（用于角标或极简加减）
  const dishQtyMap = useMemo(() => {
    const map = new Map<number, number>();
    for (const item of cart) {
      map.set(item.dishId, (map.get(item.dishId) ?? 0) + item.quantity);
    }
    return map;
  }, [cart]);

  const sections = useMemo(() => {
    const list: Array<{
      key: string;
      label: string;
      isFeatured?: boolean;
      items: Dish[];
    }> = [];

    if (featuredDishes.length > 0) {
      list.push({
        key: "featured",
        label: "招牌/时令",
        isFeatured: true,
        items: featuredDishes,
      });
    }

    for (const cat of categories) {
      const catDishes = dishes.filter((d) => d.category_id === cat.id);
      if (catDishes.length > 0) {
        list.push({
          key: `cat-${cat.id}`,
          label: cat.name,
          items: catDishes,
        });
      }
    }
    return list;
  }, [categories, dishes, featuredDishes]);

  const scrollToSection = (key: string) => {
    setActiveKey(key);
    const el = sectionRefs.current[key];
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div className="flex items-start min-h-[60vh]">
      {/* 左侧分类栏（粘性固定） */}
      <aside className="sticky top-[104px] w-24 shrink-0 bg-zinc-100/90 border-r border-zinc-200 max-h-[calc(100vh-190px)] overflow-y-auto no-scrollbar">
        {sections.map((sec) => {
          const isActive = activeKey === sec.key;
          return (
            <button
              key={sec.key}
              type="button"
              onClick={() => scrollToSection(sec.key)}
              className={`w-full px-2 py-4 text-left text-[13px] leading-snug border-l-4 transition flex items-center gap-1 ${
                isActive
                  ? "bg-white border-red-700 text-red-700 font-extrabold"
                  : "border-transparent text-zinc-700 font-medium"
              }`}
            >
              {sec.isFeatured && (
                <Flame className="w-3.5 h-3.5 shrink-0 text-red-600" />
              )}
              <span>{sec.label}</span>
            </button>
          );
        })}
      </aside>

      {/* 右侧菜品极简列表 */}
      <div className="flex-1 min-w-0 bg-white divide-y divide-zinc-100 pb-6">
        {sections.map((sec) => (
          <section
            key={sec.key}
            ref={(el) => {
              sectionRefs.current[sec.key] = el;
            }}
            className="scroll-mt-[110px]"
          >
            <div className="sticky top-[104px] z-10 bg-[#faf8f5]/95 backdrop-blur-xs px-3 py-2 border-b border-zinc-200/80 flex items-center gap-1.5">
              {sec.isFeatured && <Flame className="w-4 h-4 text-red-700" />}
              <h3 className="text-sm font-extrabold text-zinc-800">
                {sec.label}
              </h3>
              <span className="text-xs text-zinc-500">({sec.items.length})</span>
            </div>

            <div className="divide-y divide-zinc-100">
              {sec.items.map((dish) => {
                const hasSpecs =
                  Array.isArray(dish.specs) && dish.specs.length > 0;
                const inCartQty = dishQtyMap.get(dish.id) ?? 0;

                return (
                  <div
                    key={`${sec.key}-${dish.id}`}
                    onClick={() => !dish.is_sold_out && onOpenDetail(dish)}
                    className={`p-3 flex gap-3 items-center transition ${
                      dish.is_sold_out
                        ? "opacity-55 grayscale cursor-not-allowed bg-zinc-50/70"
                        : "cursor-pointer active:bg-zinc-50"
                    }`}
                  >
                    {/* 缩略图 */}
                    <div className="relative w-22 h-22 shrink-0 rounded-xl overflow-hidden bg-zinc-100 border border-zinc-200/60">
                      <img
                        src={dish.image_url || "/demo/stirfry-dish.svg"}
                        alt={dish.name}
                        className="w-full h-full object-cover"
                      />
                      {dish.is_sold_out && (
                        <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
                          <span className="text-white text-xs font-extrabold">
                            已估清
                          </span>
                        </div>
                      )}
                    </div>

                    {/* 极简文字信息：菜名 + 角标 + 价格 + 按钮 */}
                    <div className="flex-1 min-w-0 flex flex-col justify-between min-h-[88px]">
                      <div className="space-y-1">
                        <h4 className="text-[16px] font-extrabold text-zinc-900 leading-snug">
                          {dish.name}
                        </h4>
                        <DishBadges dish={dish} compact />
                      </div>

                      <div className="flex items-end justify-between gap-2 pt-1">
                        <div className="text-red-700 font-extrabold text-lg leading-none">
                          {formatPrice(dish.price_cents)}
                          <span className="text-xs font-normal text-zinc-500">
                            /{dish.unit}
                          </span>
                        </div>

                        {dish.is_sold_out ? (
                          <span className="px-2.5 py-1 rounded-lg bg-zinc-200 text-zinc-600 text-xs font-bold">
                            已售罄
                          </span>
                        ) : hasSpecs ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenDetail(dish);
                            }}
                            className="relative px-3.5 h-9 rounded-full bg-red-700 text-white text-xs font-extrabold shadow-xs active:scale-95 transition"
                          >
                            选规格
                            {inCartQty > 0 && (
                              <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-amber-400 text-zinc-950 text-[11px] font-extrabold flex items-center justify-center border border-white">
                                {inCartQty}
                              </span>
                            )}
                          </button>
                        ) : inCartQty > 0 ? (
                          <div
                            className="flex items-center gap-2"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => onDecrementSimpleDish(dish.id)}
                              className="w-8 h-8 rounded-full border-2 border-red-700 text-red-700 flex items-center justify-center active:scale-95"
                              aria-label={`减少 ${dish.name}`}
                            >
                              <Minus className="w-4 h-4 stroke-[3]" />
                            </button>
                            <span className="min-w-5 text-center text-base font-extrabold text-zinc-900">
                              {inCartQty}
                            </span>
                            <button
                              type="button"
                              onClick={() => onQuickAdd(dish)}
                              className="w-8 h-8 rounded-full bg-red-700 text-white flex items-center justify-center active:scale-95"
                              aria-label={`增加 ${dish.name}`}
                            >
                              <Plus className="w-4 h-4 stroke-[3]" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onQuickAdd(dish);
                            }}
                            className="w-9 h-9 rounded-full bg-red-700 text-white flex items-center justify-center shadow-xs active:scale-95 transition"
                            aria-label={`加入 ${dish.name}`}
                          >
                            <Plus className="w-5 h-5 stroke-[2.8]" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

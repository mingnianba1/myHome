"use client";

import { useMemo, useState } from "react";
import { Users, ShoppingBag, ChevronRight, Sparkles, AlertCircle } from "lucide-react";
import {
  RECOMMENDATION_GROUPS,
  SCENE_TAGS,
  type Dish,
  type RecommendationMenu,
} from "@/types";
import { formatPrice } from "@/lib/format";
import { DishBadges } from "./DishBadges";

interface RecommendationsViewProps {
  recommendations: RecommendationMenu[];
  onOpenDishDetail: (dish: Dish) => void;
  onAddWholeMenu: (menu: RecommendationMenu) => void;
}

export function RecommendationsView({
  recommendations,
  onOpenDishDetail,
  onAddWholeMenu,
}: RecommendationsViewProps) {
  const [selectedScene, setSelectedScene] = useState<string>("全部");

  const filterOptions = useMemo(() => {
    const existingScenes = new Set(recommendations.map((r) => r.scene_tag));
    const ordered: string[] = ["全部"];
    for (const tag of SCENE_TAGS) {
      if (existingScenes.has(tag)) ordered.push(tag);
    }
    for (const tag of existingScenes) {
      if (!ordered.includes(tag)) ordered.push(tag);
    }
    return ordered;
  }, [recommendations]);

  const filteredMenus = useMemo(() => {
    if (selectedScene === "全部") return recommendations;
    return recommendations.filter((m) => m.scene_tag === selectedScene);
  }, [recommendations, selectedScene]);

  return (
    <div className="px-4 py-4 space-y-4 pb-10">
      {/* 场景/人数筛选条 */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {filterOptions.map((scene) => {
          const active = selectedScene === scene;
          return (
            <button
              key={scene}
              type="button"
              onClick={() => setSelectedScene(scene)}
              className={`shrink-0 px-4 py-2.5 rounded-full text-sm font-bold border transition ${
                active
                  ? "bg-red-700 text-white border-red-700 shadow-xs"
                  : "bg-white text-zinc-700 border-zinc-300"
              }`}
            >
              {scene}
            </button>
          );
        })}
      </div>

      {filteredMenus.length === 0 ? (
        <div className="bg-white rounded-2xl border border-zinc-200 p-8 text-center text-zinc-500">
          该场景下暂无推荐套餐，看看其他人数搭配吧
        </div>
      ) : (
        <div className="space-y-5">
          {filteredMenus.map((menu) => {
            // 按 冷菜/热菜/汤品/主食/酒水 分组
            const grouped = new Map<string, typeof menu.items>();
            for (const g of RECOMMENDATION_GROUPS) {
              grouped.set(g, []);
            }
            for (const item of menu.items) {
              const list = grouped.get(item.group_name) ?? [];
              list.push(item);
              grouped.set(item.group_name, list);
            }

            const soldOutCount = menu.items.filter(
              (it) => it.dish?.is_sold_out
            ).length;
            const availableCents = menu.items.reduce(
              (sum, it) =>
                sum +
                (it.dish && !it.dish.is_sold_out
                  ? it.dish.price_cents * it.quantity
                  : 0),
              0
            );

            return (
              <article
                key={menu.id}
                className="bg-white rounded-3xl border border-zinc-200 shadow-sm overflow-hidden"
              >
                {/* 方案封面与标题 */}
                <div className="relative h-36 bg-red-900">
                  <img
                    src={menu.cover_image_url || "/demo/banquet-menu.svg"}
                    alt={menu.name}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                  <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-400 text-zinc-950 text-xs font-extrabold">
                      <Users className="w-3.5 h-3.5" />
                      适用 {menu.guest_count_label}
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-black/55 text-white text-xs font-bold">
                      {menu.scene_tag}
                    </span>
                  </div>
                  <div className="absolute bottom-3 left-3.5 right-3.5 flex items-end justify-between gap-2 text-white">
                    <h3 className="text-xl font-extrabold leading-tight">
                      {menu.name}
                    </h3>
                    <div className="text-right shrink-0">
                      <div className="text-[11px] text-amber-200">参考总价</div>
                      <div className="text-2xl font-extrabold text-amber-300 leading-none">
                        {formatPrice(menu.total_reference_cents)}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 推荐理由 */}
                <div className="p-4 space-y-4">
                  <p className="text-sm leading-relaxed text-zinc-700 bg-amber-50/70 border border-amber-200/70 rounded-xl p-3">
                    <Sparkles className="w-4 h-4 text-amber-600 inline mr-1 -mt-0.5" />
                    {menu.description || "本店热销经典搭配，丰俭由人。"}
                  </p>

                  {soldOutCount > 0 && (
                    <div className="flex items-start gap-2 rounded-xl bg-orange-50 border border-orange-200 px-3 py-2 text-xs text-orange-900">
                      <AlertCircle className="w-4 h-4 shrink-0 text-orange-600 mt-0.5" />
                      <span>
                        内有 {soldOutCount} 道时令菜今日已估清，整套加购时将自动跳过并不计费（当前实算 {formatPrice(availableCents)}）
                      </span>
                    </div>
                  )}

                  {/* 分组菜品清单（点击任意单道菜可查看详情简介） */}
                  <div className="space-y-3">
                    {Array.from(grouped.entries()).map(([groupName, items]) => {
                      if (items.length === 0) return null;
                      return (
                        <div key={groupName}>
                          <div className="text-xs font-extrabold text-zinc-500 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                            <span className="w-1.5 h-3.5 rounded-full bg-red-700" />
                            {groupName}（{items.length}道）
                          </div>
                          <div className="rounded-2xl border border-zinc-100 divide-y divide-zinc-100 bg-zinc-50/60">
                            {items.map((item) => {
                              const dish = item.dish;
                              if (!dish) return null;
                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => onOpenDishDetail(dish)}
                                  className={`w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left active:bg-zinc-100 transition ${
                                    dish.is_sold_out ? "opacity-55" : ""
                                  }`}
                                >
                                  <div className="min-w-0 flex-1 space-y-1">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span
                                        className={`text-[15px] font-bold ${
                                          dish.is_sold_out
                                            ? "line-through text-zinc-500"
                                            : "text-zinc-900"
                                        }`}
                                      >
                                        {dish.name}
                                      </span>
                                      {item.quantity > 1 && (
                                        <span className="text-xs font-extrabold text-red-700 bg-red-50 px-1.5 py-0.5 rounded">
                                          ×{item.quantity}
                                        </span>
                                      )}
                                      {dish.is_sold_out && (
                                        <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-zinc-200 text-zinc-600">
                                          已估清
                                        </span>
                                      )}
                                    </div>
                                    <DishBadges dish={dish} compact />
                                  </div>

                                  <div className="flex items-center gap-1 shrink-0">
                                    <span className="text-sm font-bold text-zinc-700">
                                      {formatPrice(dish.price_cents * item.quantity)}
                                    </span>
                                    <ChevronRight className="w-4 h-4 text-zinc-400" />
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* 一键整套加入购物车 */}
                  <button
                    type="button"
                    onClick={() => onAddWholeMenu(menu)}
                    className="w-full h-13 rounded-2xl bg-red-700 text-white text-base font-extrabold flex items-center justify-center gap-2 shadow-md active:scale-[0.98] transition"
                  >
                    <ShoppingBag className="w-5 h-5" />
                    一键整套加入购物车（可自由增删）
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

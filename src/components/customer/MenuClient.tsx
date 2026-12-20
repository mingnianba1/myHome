"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ReceiptText, Utensils, Award, CheckCircle2 } from "lucide-react";
import type {
  CartItem,
  Category,
  DiningTable,
  Dish,
  RecommendationMenu,
  SelectedSpec,
} from "@/types";
import { buildCartKey } from "@/lib/format";
import { FeaturedStrip } from "./FeaturedStrip";
import { DishListSection } from "./DishListSection";
import { DishDetailModal } from "./DishDetailModal";
import { RecommendationsView } from "./RecommendationsView";
import { CartBar } from "./CartBar";

interface MenuClientProps {
  table: DiningTable;
  categories: Category[];
  dishes: Dish[];
  recommendations: RecommendationMenu[];
  openOrderCount: number;
}

export function MenuClient({
  table,
  categories,
  dishes,
  recommendations,
  openOrderCount,
}: MenuClientProps) {
  const router = useRouter();
  const storageKey = `myhome_cart_table_${table.id}`;

  const [activeTab, setActiveTab] = useState<"menu" | "recommendations">(
    "menu"
  );
  const [cart, setCart] = useState<CartItem[]>([]);
  const [detailDish, setDetailDish] = useState<Dish | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // 恢复本桌本地购物车，并自动过滤已估清或下架菜品
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (!raw) return;
      const parsed: CartItem[] = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      const validIds = new Set(
        dishes.filter((d) => !d.is_sold_out).map((d) => d.id)
      );
      setCart(parsed.filter((item) => validIds.has(item.dishId)));
    } catch {
      // ignore storage errors
    }
  }, [storageKey, dishes]);

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [storageKey, cart]);

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const featuredDishes = useMemo(
    () => dishes.filter((d) => d.is_signature || d.is_seasonal),
    [dishes]
  );

  const addToCart = (
    dish: Dish,
    selectedSpecs: SelectedSpec[],
    quantity: number
  ) => {
    if (dish.is_sold_out) {
      showToast(`「${dish.name}」今日已估清`);
      return;
    }
    const deltaCents = selectedSpecs.reduce(
      (sum, s) => sum + s.priceDeltaCents,
      0
    );
    const unitPriceCents = dish.price_cents + deltaCents;
    const cartKey = buildCartKey(dish.id, selectedSpecs);

    setCart((prev) => {
      const existing = prev.find((i) => i.cartKey === cartKey);
      if (existing) {
        return prev.map((i) =>
          i.cartKey === cartKey
            ? { ...i, quantity: Math.min(99, i.quantity + quantity) }
            : i
        );
      }
      return [
        ...prev,
        {
          cartKey,
          dishId: dish.id,
          name: dish.name,
          unit: dish.unit,
          imageUrl: dish.image_url,
          basePriceCents: dish.price_cents,
          unitPriceCents,
          selectedSpecs,
          quantity,
        },
      ];
    });
    setSubmitError(null);
  };

  const quickAddDish = (dish: Dish) => {
    addToCart(dish, [], 1);
  };

  const decrementSimpleDish = (dishId: number) => {
    const key = buildCartKey(dishId, []);
    updateQty(key, -1);
  };

  const updateQty = (cartKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.cartKey === cartKey
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
    setSubmitError(null);
  };

  const addWholeRecommendation = (menu: RecommendationMenu) => {
    const skipped: string[] = [];
    let addedCount = 0;

    for (const item of menu.items) {
      const dish = item.dish;
      if (!dish) continue;
      if (dish.is_sold_out) {
        skipped.push(dish.name);
        continue;
      }

      // 若该菜品有规格，自动选用每组第一项默认规格
      const defaultSpecs: SelectedSpec[] = (dish.specs ?? [])
        .filter((g) => g.options.length > 0)
        .map((g) => ({
          name: g.name,
          option: g.options[0].label,
          priceDeltaCents: g.options[0].priceDeltaCents || 0,
        }));

      addToCart(dish, defaultSpecs, item.quantity);
      addedCount += item.quantity;
    }

    if (addedCount === 0) {
      showToast("该套餐内菜品目前均已估清，请选择其他搭配");
      return;
    }

    if (skipped.length > 0) {
      showToast(
        `已加购 ${addedCount} 份！「${skipped.join("、")}」已估清已自动跳过，可在购物车自由增删`
      );
    } else {
      showToast(
        `已整套加入「${menu.name}」（共${addedCount}份），可在底部购物车自由增删`
      );
    }
  };

  const handleSubmitOrder = async (note: string) => {
    if (cart.length === 0 || isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableId: table.id,
          note,
          items: cart.map((item) => ({
            dishId: item.dishId,
            quantity: item.quantity,
            selectedSpecs: item.selectedSpecs.map((s) => ({
              name: s.name,
              option: s.option,
            })),
          })),
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setSubmitError(data?.error || "下单失败，请重试");
        return;
      }

      setCart([]);
      window.localStorage.removeItem(storageKey);
      router.push(`/o/${table.id}?justOrdered=1`);
    } catch {
      setSubmitError("网络连接异常，请稍后重试");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen max-w-lg mx-auto bg-[#faf8f5] pb-24 relative shadow-sm">
      {/* 顶部固定栏：桌号 + 已点订单 + 主视图切换 */}
      <header className="sticky top-0 z-30 bg-red-700 text-white shadow-md">
        <div className="px-4 py-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-lg bg-amber-400 text-zinc-950 text-base font-extrabold">
                {table.name}
              </span>
              <h1 className="text-base font-bold truncate">吾家小馆</h1>
            </div>
          </div>

          <Link
            href={`/o/${table.id}`}
            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-sm font-bold border border-white/25 active:scale-95 transition"
          >
            <ReceiptText className="w-4 h-4 text-amber-200" />
            <span>已点订单</span>
            {openOrderCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-zinc-950 text-xs font-extrabold leading-none">
                {openOrderCount}
              </span>
            )}
          </Link>
        </div>

        {/* 顶部双 Tab：常规点菜 / 酒席与聚餐推荐菜单 */}
        <div className="px-3 pb-2.5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("menu")}
            className={`h-10 rounded-xl text-sm font-extrabold flex items-center justify-center gap-1.5 transition ${
              activeTab === "menu"
                ? "bg-white text-red-700 shadow-xs"
                : "bg-red-800/70 text-red-100"
            }`}
          >
            <Utensils className="w-4 h-4" />
            常规点菜
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("recommendations")}
            className={`h-10 rounded-xl text-sm font-extrabold flex items-center justify-center gap-1.5 transition ${
              activeTab === "recommendations"
                ? "bg-amber-400 text-zinc-950 shadow-xs"
                : "bg-red-800/70 text-amber-200"
            }`}
          >
            <Award className="w-4 h-4" />
            酒席/聚餐推荐 ({recommendations.length})
          </button>
        </div>
      </header>

      {/* 友好提示条 */}
      {toast && (
        <div className="fixed top-28 inset-x-4 z-50 max-w-md mx-auto">
          <div className="rounded-2xl bg-zinc-900/95 text-white px-4 py-3 text-sm font-bold shadow-xl flex items-start gap-2.5 border border-amber-400/40">
            <CheckCircle2 className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <span className="leading-snug">{toast}</span>
          </div>
        </div>
      )}

      {/* 主体内容 */}
      {activeTab === "menu" ? (
        <>
          <FeaturedStrip
            dishes={featuredDishes}
            onOpenDetail={setDetailDish}
            onQuickAdd={quickAddDish}
          />
          <DishListSection
            categories={categories}
            dishes={dishes}
            featuredDishes={featuredDishes}
            cart={cart}
            onOpenDetail={setDetailDish}
            onQuickAdd={quickAddDish}
            onDecrementSimpleDish={decrementSimpleDish}
          />
        </>
      ) : (
        <RecommendationsView
          recommendations={recommendations}
          onOpenDishDetail={setDetailDish}
          onAddWholeMenu={addWholeRecommendation}
        />
      )}

      {/* 菜品详情弹窗 */}
      <DishDetailModal
        dish={detailDish}
        onClose={() => setDetailDish(null)}
        onAddToCart={addToCart}
      />

      {/* 底部购物车栏 */}
      <CartBar
        cart={cart}
        tableName={table.name}
        onUpdateQty={updateQty}
        onClearCart={() => setCart([])}
        onSubmitOrder={handleSubmitOrder}
        isSubmitting={isSubmitting}
        submitError={submitError}
      />
    </div>
  );
}

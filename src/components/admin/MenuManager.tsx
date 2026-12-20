"use client";

import { useMemo, useState } from "react";
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  FolderPlus,
  Flame,
  Sparkles,
} from "lucide-react";
import type { Category, Dish } from "@/types";
import { formatPrice } from "@/lib/format";
import { DishFormModal } from "./DishFormModal";

interface MenuManagerProps {
  initialCategories: Category[];
  initialDishes: Dish[];
}

export function MenuManager({
  initialCategories,
  initialDishes,
}: MenuManagerProps) {
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [dishes, setDishes] = useState<Dish[]>(initialDishes);
  const [searchText, setSearchText] = useState("");
  const [selectedCatId, setSelectedCatId] = useState<number | "ALL">("ALL");
  const [editingDish, setEditingDish] = useState<Dish | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const reloadMenu = async () => {
    const [catRes, dishRes] = await Promise.all([
      fetch("/api/admin/categories", { cache: "no-store" }),
      fetch("/api/admin/dishes", { cache: "no-store" }),
    ]);
    if (catRes.ok) {
      const cData = await catRes.json();
      setCategories(cData.categories ?? []);
    }
    if (dishRes.ok) {
      const dData = await dishRes.json();
      setDishes(dData.dishes ?? []);
    }
  };

  const filteredDishes = useMemo(() => {
    const kw = searchText.trim().toLowerCase();
    return dishes.filter((d) => {
      if (selectedCatId !== "ALL" && d.category_id !== selectedCatId) {
        return false;
      }
      if (!kw) return true;
      return (
        d.name.toLowerCase().includes(kw) ||
        (d.category_name ?? "").toLowerCase().includes(kw)
      );
    });
  }, [dishes, searchText, selectedCatId]);

  const toggleSoldOut = async (dish: Dish) => {
    const nextSoldOut = !dish.is_sold_out;
    setTogglingId(dish.id);
    setDishes((prev) =>
      prev.map((d) =>
        d.id === dish.id ? { ...d, is_sold_out: nextSoldOut } : d
      )
    );
    try {
      const res = await fetch(`/api/admin/dishes/${dish.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_sold_out: nextSoldOut }),
      });
      if (!res.ok) {
        // 回滚
        setDishes((prev) =>
          prev.map((d) =>
            d.id === dish.id ? { ...d, is_sold_out: dish.is_sold_out } : d
          )
        );
        alert("切换估清状态失败");
      }
    } finally {
      setTogglingId(null);
    }
  };

  const handleDeleteDish = async (dish: Dish) => {
    if (!window.confirm(`确定要下架并删除「${dish.name}」吗？`)) return;
    const res = await fetch(`/api/admin/dishes/${dish.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setDishes((prev) => prev.filter((d) => d.id !== dish.id));
    } else {
      alert("删除失败，请重试");
    }
  };

  const handleAddCategory = async () => {
    const name = window.prompt("请输入新菜品分类名称（如：铁板烧烤、甜品）：");
    if (!name || !name.trim()) return;
    const res = await fetch("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim() }),
    });
    if (res.ok) {
      await reloadMenu();
    } else {
      alert("新增分类失败");
    }
  };

  const soldOutCount = dishes.filter((d) => d.is_sold_out).length;

  return (
    <div className="space-y-4">
      {/* 顶部工具栏 */}
      <div className="bg-white rounded-2xl border border-zinc-200 p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-extrabold text-zinc-900">
              菜品与一键估清管理
            </h1>
            <p className="text-xs text-zinc-500">
              共 {dishes.length} 道在架菜品 · 当前已估清{" "}
              <strong className="text-red-700">{soldOutCount}</strong> 道
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAddCategory}
              className="h-11 px-3.5 rounded-xl bg-zinc-100 text-zinc-800 text-sm font-bold inline-flex items-center gap-1.5"
            >
              <FolderPlus className="w-4 h-4" />
              加分类
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingDish(null);
                setModalOpen(true);
              }}
              className="h-11 px-4 rounded-xl bg-red-700 text-white text-sm font-extrabold inline-flex items-center gap-1.5 shadow-xs active:scale-95"
            >
              <Plus className="w-5 h-5" />
              新增菜品
            </button>
          </div>
        </div>

        {/* 搜索框 */}
        <div className="relative">
          <Search className="w-5 h-5 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="搜索菜品名称或分类（如：红烧肉、鲈鱼、凉菜）"
            className="w-full h-11 pl-11 pr-4 rounded-xl border border-zinc-300 text-sm font-medium focus:outline-none focus:border-red-700"
          />
        </div>

        {/* 分类筛选 */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => setSelectedCatId("ALL")}
            className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-extrabold border ${
              selectedCatId === "ALL"
                ? "bg-zinc-900 text-white border-zinc-900"
                : "bg-zinc-50 text-zinc-700 border-zinc-200"
            }`}
          >
            全部分类
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCatId(cat.id)}
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold border ${
                selectedCatId === cat.id
                  ? "bg-red-700 text-white border-red-700"
                  : "bg-zinc-50 text-zinc-700 border-zinc-200"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* 菜品列表 */}
      <div className="space-y-3">
        {filteredDishes.map((dish) => (
          <div
            key={dish.id}
            className={`bg-white rounded-2xl border p-3.5 flex items-center gap-3 shadow-xs transition ${
              dish.is_sold_out
                ? "border-zinc-300 bg-zinc-50/90"
                : "border-zinc-200"
            }`}
          >
            <img
              src={dish.image_url || "/demo/stirfry-dish.svg"}
              alt={dish.name}
              className={`w-18 h-18 rounded-xl object-cover border border-zinc-200 shrink-0 ${
                dish.is_sold_out ? "grayscale opacity-60" : ""
              }`}
            />

            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className="text-base font-extrabold text-zinc-900">
                  {dish.name}
                </h3>
                {dish.is_signature && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-red-100 text-red-800 text-[11px] font-bold">
                    <Flame className="w-3 h-3" />
                    招牌
                  </span>
                )}
                {dish.is_seasonal && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                    <Sparkles className="w-3 h-3" />
                    {dish.seasonal_tag || "季节限定"}
                  </span>
                )}
              </div>

              <div className="text-xs text-zinc-500">
                {dish.category_name} ·{" "}
                <span className="text-red-700 font-extrabold text-sm">
                  {formatPrice(dish.price_cents)}/{dish.unit}
                </span>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setEditingDish(dish);
                    setModalOpen(true);
                  }}
                  className="h-8 px-2.5 rounded-lg bg-zinc-100 text-zinc-800 text-xs font-bold inline-flex items-center gap-1"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  编辑
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteDish(dish)}
                  className="h-8 px-2.5 rounded-lg bg-red-50 text-red-700 text-xs font-bold inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  删除
                </button>
              </div>
            </div>

            {/* 右侧醒目的一键“在售 / 估清”开关 */}
            <button
              type="button"
              disabled={togglingId === dish.id}
              onClick={() => toggleSoldOut(dish)}
              className={`shrink-0 w-24 h-12 rounded-2xl text-sm font-extrabold border-2 transition active:scale-95 ${
                dish.is_sold_out
                  ? "bg-zinc-800 border-zinc-800 text-amber-300"
                  : "bg-emerald-600 border-emerald-600 text-white shadow-xs"
              }`}
            >
              {dish.is_sold_out ? "已估清" : "在售中"}
            </button>
          </div>
        ))}
      </div>

      {modalOpen && (
        <DishFormModal
          dish={editingDish}
          categories={categories}
          onClose={() => setModalOpen(false)}
          onSaved={reloadMenu}
        />
      )}
    </div>
  );
}

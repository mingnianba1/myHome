"use client";

import { useMemo, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  X,
  Search,
  Users,
  Loader2,
  Minus,
} from "lucide-react";
import {
  RECOMMENDATION_GROUPS,
  SCENE_TAGS,
  type Dish,
  type RecommendationMenu,
} from "@/types";
import { formatPrice } from "@/lib/format";
import { ImageUploader } from "./ImageUploader";

interface RecommendationManagerProps {
  initialRecommendations: RecommendationMenu[];
  dishes: Dish[];
}

interface DraftItem {
  dish_id: number;
  group_name: string;
  quantity: number;
}

function guessGroupName(categoryName?: string): string {
  const c = categoryName ?? "";
  if (c.includes("凉") || c.includes("冷")) return "冷菜";
  if (c.includes("汤") || c.includes("煲")) return "汤品";
  if (c.includes("主食") || c.includes("点心") || c.includes("饭")) return "主食";
  if (c.includes("酒") || c.includes("饮") || c.includes("茶")) return "酒水";
  return "热菜";
}

export function RecommendationManager({
  initialRecommendations,
  dishes,
}: RecommendationManagerProps) {
  const [list, setList] = useState<RecommendationMenu[]>(
    initialRecommendations
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RecommendationMenu | null>(null);

  // 表单状态
  const [name, setName] = useState("");
  const [sceneTag, setSceneTag] = useState<string>(SCENE_TAGS[0]);
  const [guestCountLabel, setGuestCountLabel] = useState("6人");
  const [description, setDescription] = useState("");
  const [coverImageUrl, setCoverImageUrl] = useState<string | null>(null);
  const [isActive, setIsActive] = useState(true);
  const [draftItems, setDraftItems] = useState<DraftItem[]>([]);
  const [dishSearch, setDishSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const dishById = useMemo(() => {
    const m = new Map<number, Dish>();
    for (const d of dishes) m.set(d.id, d);
    return m;
  }, [dishes]);

  const reload = async () => {
    const res = await fetch("/api/admin/recommendations", {
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      setList(data.recommendations ?? []);
    }
  };

  const openCreate = () => {
    setEditing(null);
    setName("");
    setSceneTag(SCENE_TAGS[1]);
    setGuestCountLabel("8-10人");
    setDescription("");
    setCoverImageUrl("/demo/banquet-menu.svg");
    setIsActive(true);
    setDraftItems([]);
    setDishSearch("");
    setErrMsg(null);
    setModalOpen(true);
  };

  const openEdit = (menu: RecommendationMenu) => {
    setEditing(menu);
    setName(menu.name);
    setSceneTag(menu.scene_tag);
    setGuestCountLabel(menu.guest_count_label);
    setDescription(menu.description);
    setCoverImageUrl(menu.cover_image_url);
    setIsActive(menu.is_active);
    setDraftItems(
      menu.items.map((it) => ({
        dish_id: it.dish_id,
        group_name: it.group_name,
        quantity: it.quantity,
      }))
    );
    setDishSearch("");
    setErrMsg(null);
    setModalOpen(true);
  };

  const toggleDish = (dish: Dish) => {
    setDraftItems((prev) => {
      const exists = prev.some((i) => i.dish_id === dish.id);
      if (exists) {
        return prev.filter((i) => i.dish_id !== dish.id);
      }
      return [
        ...prev,
        {
          dish_id: dish.id,
          group_name: guessGroupName(dish.category_name),
          quantity: 1,
        },
      ];
    });
  };

  const updateDraftItem = (
    dishId: number,
    patch: Partial<Pick<DraftItem, "group_name" | "quantity">>
  ) => {
    setDraftItems((prev) =>
      prev.map((i) => (i.dish_id === dishId ? { ...i, ...patch } : i))
    );
  };

  const draftTotalCents = useMemo(() => {
    return draftItems.reduce((sum, it) => {
      const d = dishById.get(it.dish_id);
      return sum + (d ? d.price_cents * it.quantity : 0);
    }, 0);
  }, [draftItems, dishById]);

  const filteredPickerDishes = useMemo(() => {
    const kw = dishSearch.trim().toLowerCase();
    if (!kw) return dishes;
    return dishes.filter(
      (d) =>
        d.name.toLowerCase().includes(kw) ||
        (d.category_name ?? "").toLowerCase().includes(kw)
    );
  }, [dishes, dishSearch]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrMsg("请输入方案名称");
      return;
    }
    if (draftItems.length === 0) {
      setErrMsg("请至少勾选一道菜品");
      return;
    }

    setSaving(true);
    setErrMsg(null);
    try {
      const url = editing
        ? `/api/admin/recommendations/${editing.id}`
        : "/api/admin/recommendations";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          scene_tag: sceneTag,
          guest_count_label: guestCountLabel.trim() || "6人",
          description: description.trim(),
          cover_image_url: coverImageUrl,
          is_active: isActive,
          items: draftItems,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setErrMsg(data?.error || "保存失败");
        return;
      }

      await reload();
      setModalOpen(false);
    } catch {
      setErrMsg("网络错误，保存失败");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (menu: RecommendationMenu) => {
    const nextActive = !menu.is_active;
    setList((prev) =>
      prev.map((m) => (m.id === menu.id ? { ...m, is_active: nextActive } : m))
    );
    const res = await fetch(`/api/admin/recommendations/${menu.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: nextActive }),
    });
    if (!res.ok) {
      await reload();
    }
  };

  const handleDelete = async (menu: RecommendationMenu) => {
    if (!window.confirm(`确定删除推荐方案「${menu.name}」吗？`)) return;
    const res = await fetch(`/api/admin/recommendations/${menu.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setList((prev) => prev.filter((m) => m.id !== menu.id));
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-zinc-200 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-zinc-900">
            酒席与聚餐推荐菜单管理
          </h1>
          <p className="text-xs text-zinc-500">
            自由组合现有菜品库，方便大桌酒席与聚餐顾客一键加购
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="h-11 px-4 rounded-xl bg-red-700 text-white text-sm font-extrabold inline-flex items-center gap-1.5 shadow-xs active:scale-95"
        >
          <Plus className="w-5 h-5" />
          新建推荐方案
        </button>
      </div>

      {/* 方案卡片列表 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {list.map((menu) => (
          <div
            key={menu.id}
            className={`bg-white rounded-2xl border p-4 shadow-xs flex flex-col justify-between gap-3 ${
              menu.is_active ? "border-zinc-200" : "border-zinc-300 opacity-70"
            }`}
          >
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap mb-1">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-xs font-extrabold">
                      <Users className="w-3.5 h-3.5" />
                      {menu.guest_count_label}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-700 text-xs font-bold">
                      {menu.scene_tag}
                    </span>
                  </div>
                  <h3 className="text-lg font-extrabold text-zinc-900">
                    {menu.name}
                  </h3>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xl font-extrabold text-red-700">
                    {formatPrice(menu.total_reference_cents)}
                  </div>
                  <div className="text-xs text-zinc-500">
                    共 {menu.items.length} 道菜
                  </div>
                </div>
              </div>

              <p className="text-xs text-zinc-600 line-clamp-2">
                {menu.description || "暂无简介"}
              </p>

              <div className="text-xs text-zinc-700 bg-zinc-50 rounded-xl p-2.5 leading-relaxed">
                {menu.items
                  .map(
                    (it) =>
                      `${it.dish?.name ?? ""}${
                        it.quantity > 1 ? `×${it.quantity}` : ""
                      }`
                  )
                  .join("、")}
              </div>
            </div>

            <div className="pt-2 border-t border-zinc-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEdit(menu)}
                  className="h-9 px-3 rounded-xl bg-zinc-100 text-zinc-800 text-xs font-bold inline-flex items-center gap-1"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  编辑菜品
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(menu)}
                  className="h-9 px-3 rounded-xl bg-red-50 text-red-700 text-xs font-bold inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  删除
                </button>
              </div>

              <button
                type="button"
                onClick={() => toggleActive(menu)}
                className={`h-9 px-4 rounded-xl text-xs font-extrabold ${
                  menu.is_active
                    ? "bg-emerald-600 text-white"
                    : "bg-zinc-700 text-zinc-200"
                }`}
              >
                {menu.is_active ? "已上架" : "已下架"}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* 新建 / 编辑弹窗 */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[92vh] bg-white rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between bg-zinc-50">
              <h2 className="text-lg font-extrabold text-zinc-900">
                {editing ? "编辑推荐方案" : "新建酒席 / 聚餐推荐方案"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-9 h-9 rounded-full bg-zinc-200 text-zinc-800 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSave}
              className="flex-1 overflow-y-auto p-5 space-y-5"
            >
              <ImageUploader
                value={coverImageUrl}
                onChange={setCoverImageUrl}
                label="方案封面图（选填）"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-sm font-bold text-zinc-800">
                    方案名称 *
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="如：十全十美标准酒席"
                    className="w-full h-11 px-3.5 rounded-xl border border-zinc-300 text-sm font-bold focus:outline-none focus:border-red-700"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-sm font-bold text-zinc-800">
                    适用人数标签 *
                  </label>
                  <input
                    type="text"
                    value={guestCountLabel}
                    onChange={(e) => setGuestCountLabel(e.target.value)}
                    placeholder="如：10人酒席 / 4-6人"
                    className="w-full h-11 px-3.5 rounded-xl border border-zinc-300 text-sm font-bold focus:outline-none focus:border-red-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-sm font-bold text-zinc-800">
                    筛选场景分类
                  </label>
                  <select
                    value={sceneTag}
                    onChange={(e) => setSceneTag(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-zinc-300 bg-white text-sm font-bold"
                  >
                    {SCENE_TAGS.map((tag) => (
                      <option key={tag} value={tag}>
                        {tag}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-end pb-2">
                  <label className="flex items-center gap-2.5 text-sm font-bold text-zinc-800">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="w-5 h-5 accent-emerald-700"
                    />
                    立即上架展示给顾客
                  </label>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-bold text-zinc-800">
                  方案简介 / 推荐理由
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  placeholder="介绍几凉几热几汤、适合什么场合..."
                  className="w-full rounded-xl border border-zinc-300 p-3 text-sm focus:outline-none focus:border-red-700"
                />
              </div>

              {/* 已选菜品编排 */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold text-zinc-900">
                    已选菜品（{draftItems.length} 道）
                  </span>
                  <span className="text-sm font-extrabold text-red-700">
                    参考总价：{formatPrice(draftTotalCents)}
                  </span>
                </div>

                {draftItems.length > 0 && (
                  <div className="rounded-2xl border border-zinc-200 divide-y divide-zinc-100 bg-amber-50/40">
                    {draftItems.map((it) => {
                      const d = dishById.get(it.dish_id);
                      if (!d) return null;
                      return (
                        <div
                          key={it.dish_id}
                          className="p-2.5 flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="font-bold text-sm text-zinc-900 min-w-[120px] flex-1">
                            {d.name}
                            <span className="text-xs text-red-700 ml-1.5">
                              {formatPrice(d.price_cents)}
                            </span>
                          </div>

                          <select
                            value={it.group_name}
                            onChange={(e) =>
                              updateDraftItem(it.dish_id, {
                                group_name: e.target.value,
                              })
                            }
                            className="h-8 px-2 rounded-lg border border-zinc-300 bg-white text-xs font-bold"
                          >
                            {RECOMMENDATION_GROUPS.map((g) => (
                              <option key={g} value={g}>
                                {g}
                              </option>
                            ))}
                          </select>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                it.quantity <= 1
                                  ? toggleDish(d)
                                  : updateDraftItem(it.dish_id, {
                                      quantity: it.quantity - 1,
                                    })
                              }
                              className="w-7 h-7 rounded-lg border border-zinc-300 bg-white flex items-center justify-center"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-6 text-center text-sm font-extrabold">
                              {it.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateDraftItem(it.dish_id, {
                                  quantity: Math.min(20, it.quantity + 1),
                                })
                              }
                              className="w-7 h-7 rounded-lg bg-zinc-900 text-white flex items-center justify-center"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 从菜品库勾选 */}
              <div className="space-y-2">
                <div className="text-sm font-bold text-zinc-800">
                  从菜品库勾选添加
                </div>
                <div className="relative">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={dishSearch}
                    onChange={(e) => setDishSearch(e.target.value)}
                    placeholder="搜索菜品名快速勾选..."
                    className="w-full h-10 pl-9 pr-3 rounded-xl border border-zinc-300 text-sm"
                  />
                </div>
                <div className="max-h-56 overflow-y-auto rounded-2xl border border-zinc-200 divide-y divide-zinc-100">
                  {filteredPickerDishes.map((d) => {
                    const checked = draftItems.some((i) => i.dish_id === d.id);
                    return (
                      <label
                        key={d.id}
                        className={`px-3 py-2.5 flex items-center justify-between gap-2 cursor-pointer ${
                          checked ? "bg-red-50/70" : "bg-white"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleDish(d)}
                            className="w-5 h-5 accent-red-700 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-zinc-900 truncate">
                              {d.name}
                            </div>
                            <div className="text-xs text-zinc-500">
                              {d.category_name}
                            </div>
                          </div>
                        </div>
                        <span className="text-sm font-bold text-red-700 shrink-0">
                          {formatPrice(d.price_cents)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {errMsg && (
                <div className="rounded-xl bg-red-50 border border-red-300 p-3 text-sm font-bold text-red-700">
                  {errMsg}
                </div>
              )}

              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-12 px-5 rounded-2xl border border-zinc-300 text-zinc-700 font-bold"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 h-12 rounded-2xl bg-red-700 text-white text-base font-extrabold flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-5 h-5 animate-spin" />}
                  {saving ? "保存中..." : "保存推荐方案"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

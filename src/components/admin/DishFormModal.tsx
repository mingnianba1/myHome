"use client";

import { useState } from "react";
import { X, Plus, Trash2, Flame, Sparkles, Loader2 } from "lucide-react";
import type { Category, Dish, DishSpecGroup } from "@/types";
import { formatYuanInput, parseYuanToCents } from "@/lib/format";
import { ImageUploader } from "./ImageUploader";

interface DishFormModalProps {
  dish: Dish | null;
  categories: Category[];
  onClose: () => void;
  onSaved: () => void;
}

export function DishFormModal({
  dish,
  categories,
  onClose,
  onSaved,
}: DishFormModalProps) {
  const isEdit = Boolean(dish);

  const [name, setName] = useState(dish?.name ?? "");
  const [categoryId, setCategoryId] = useState<number>(
    dish?.category_id ?? categories[0]?.id ?? 0
  );
  const [priceYuan, setPriceYuan] = useState(
    dish ? formatYuanInput(dish.price_cents) : ""
  );
  const [unit, setUnit] = useState(dish?.unit ?? "份");
  const [description, setDescription] = useState(dish?.description ?? "");
  const [imageUrl, setImageUrl] = useState<string | null>(
    dish?.image_url ?? null
  );
  const [isSignature, setIsSignature] = useState(dish?.is_signature ?? false);
  const [isSeasonal, setIsSeasonal] = useState(dish?.is_seasonal ?? false);
  const [seasonalTag, setSeasonalTag] = useState(dish?.seasonal_tag ?? "");
  const [isSoldOut, setIsSoldOut] = useState(dish?.is_sold_out ?? false);
  const [specs, setSpecs] = useState<DishSpecGroup[]>(
    Array.isArray(dish?.specs) ? dish.specs : []
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const addSpecGroup = () => {
    setSpecs((prev) => [
      ...prev,
      {
        name: "辣度",
        required: true,
        options: [
          { label: "微辣", priceDeltaCents: 0 },
          { label: "中辣", priceDeltaCents: 0 },
        ],
      },
    ]);
  };

  const removeSpecGroup = (idx: number) => {
    setSpecs((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateGroupName = (idx: number, nextName: string) => {
    setSpecs((prev) =>
      prev.map((g, i) => (i === idx ? { ...g, name: nextName } : g))
    );
  };

  const addSpecOption = (groupIdx: number) => {
    setSpecs((prev) =>
      prev.map((g, i) =>
        i === groupIdx
          ? {
              ...g,
              options: [...g.options, { label: "", priceDeltaCents: 0 }],
            }
          : g
      )
    );
  };

  const updateSpecOption = (
    groupIdx: number,
    optIdx: number,
    field: "label" | "priceDeltaCents",
    val: string
  ) => {
    setSpecs((prev) =>
      prev.map((g, gi) => {
        if (gi !== groupIdx) return g;
        return {
          ...g,
          options: g.options.map((o, oi) => {
            if (oi !== optIdx) return o;
            if (field === "label") return { ...o, label: val };
            const cents = parseYuanToCents(val);
            return { ...o, priceDeltaCents: cents < 0 ? 0 : cents };
          }),
        };
      })
    );
  };

  const removeSpecOption = (groupIdx: number, optIdx: number) => {
    setSpecs((prev) =>
      prev.map((g, gi) =>
        gi === groupIdx
          ? { ...g, options: g.options.filter((_, oi) => oi !== optIdx) }
          : g
      )
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceCents = parseYuanToCents(priceYuan);
    if (!name.trim()) {
      setError("请填写菜品名称");
      return;
    }
    if (!categoryId) {
      setError("请选择所属分类");
      return;
    }
    if (priceCents < 0) {
      setError("请输入合法价格（元）");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const endpoint = isEdit
        ? `/api/admin/dishes/${dish!.id}`
        : "/api/admin/dishes";
      const method = isEdit ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          category_id: categoryId,
          price_cents: priceCents,
          unit: unit.trim() || "份",
          description: description.trim(),
          image_url: imageUrl,
          is_signature: isSignature,
          is_seasonal: isSeasonal,
          seasonal_tag: isSeasonal ? seasonalTag.trim() || null : null,
          is_sold_out: isSoldOut,
          specs,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || "保存失败，请检查填写内容");
        return;
      }

      onSaved();
      onClose();
    } catch {
      setError("网络错误，保存失败");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[92vh] bg-white rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between bg-zinc-50">
          <h2 className="text-lg font-extrabold text-zinc-900">
            {isEdit ? "编辑菜品" : "新增菜品"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-zinc-200 text-zinc-800 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-5 space-y-5"
        >
          {/* 图片上传 */}
          <ImageUploader value={imageUrl} onChange={setImageUrl} />

          {/* 名称 + 分类 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-sm font-bold text-zinc-800">
                菜品名称 *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="如：外婆红烧肉"
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-300 text-base font-medium focus:outline-none focus:border-red-700"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-bold text-zinc-800">
                所属分类 *
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(Number(e.target.value))}
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-300 text-base font-medium bg-white focus:outline-none focus:border-red-700"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 价格 + 单位 */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-sm font-bold text-zinc-800">
                售价（元）*
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={priceYuan}
                onChange={(e) => setPriceYuan(e.target.value)}
                placeholder="如：48"
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-300 text-base font-bold focus:outline-none focus:border-red-700"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-bold text-zinc-800">
                计价单位
              </label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="份 / 条 / 锅"
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-300 text-base focus:outline-none focus:border-red-700"
              />
            </div>
          </div>

          {/* 特色与时令标记 */}
          <div className="rounded-2xl bg-amber-50/70 border border-amber-200 p-4 space-y-3">
            <div className="text-sm font-extrabold text-amber-950">
              招牌特色与季节限定（开启后自动展示在顾客端顶部推荐区）
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex items-center gap-3 p-3 rounded-xl bg-white border-2 border-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isSignature}
                  onChange={(e) => setIsSignature(e.target.checked)}
                  className="w-5 h-5 accent-red-700"
                />
                <span className="flex items-center gap-1.5 text-sm font-extrabold text-red-800">
                  <Flame className="w-4 h-4" />
                  招牌特色
                </span>
              </label>

              <label className="flex items-center gap-3 p-3 rounded-xl bg-white border-2 border-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isSeasonal}
                  onChange={(e) => setIsSeasonal(e.target.checked)}
                  className="w-5 h-5 accent-emerald-700"
                />
                <span className="flex items-center gap-1.5 text-sm font-extrabold text-emerald-800">
                  <Sparkles className="w-4 h-4" />
                  季节限定
                </span>
              </label>
            </div>

            {isSeasonal && (
              <div className="space-y-1">
                <label className="block text-xs font-bold text-emerald-900">
                  时令角标文字（选填，留空默认显示“季节限定”）
                </label>
                <input
                  type="text"
                  value={seasonalTag}
                  onChange={(e) => setSeasonalTag(e.target.value)}
                  placeholder="例如：冬季限定、春季尝鲜、当季鲜货"
                  maxLength={30}
                  className="w-full h-10 px-3 rounded-xl border border-emerald-300 bg-white text-sm font-medium focus:outline-none focus:border-emerald-700"
                />
              </div>
            )}
          </div>

          {/* 完整菜品简介 */}
          <div className="space-y-1.5">
            <label className="block text-sm font-bold text-zinc-800">
              菜品详情简介（点击菜品弹窗时向顾客展示）
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="介绍主要食材、口味特色、时令亮点或推荐理由..."
              className="w-full rounded-xl border border-zinc-300 p-3 text-sm leading-relaxed focus:outline-none focus:border-red-700"
            />
          </div>

          {/* 规格组配置 */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-zinc-800">
                规格选项（选填，如大小份、辣度）
              </span>
              <button
                type="button"
                onClick={addSpecGroup}
                className="h-9 px-3 rounded-xl bg-zinc-100 text-zinc-800 text-xs font-bold inline-flex items-center gap-1"
              >
                <Plus className="w-4 h-4" />
                添加规格组
              </button>
            </div>

            {specs.map((group, gi) => (
              <div
                key={gi}
                className="rounded-2xl border border-zinc-200 bg-zinc-50 p-3 space-y-2.5"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={group.name}
                    onChange={(e) => updateGroupName(gi, e.target.value)}
                    placeholder="规格名（如：份量 / 辣度）"
                    className="flex-1 h-9 px-3 rounded-lg border border-zinc-300 bg-white text-sm font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => removeSpecGroup(gi)}
                    className="h-9 px-2.5 rounded-lg text-red-600 bg-red-50 text-xs font-bold"
                  >
                    删组
                  </button>
                </div>

                <div className="space-y-2">
                  {group.options.map((opt, oi) => (
                    <div key={oi} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={opt.label}
                        onChange={(e) =>
                          updateSpecOption(gi, oi, "label", e.target.value)
                        }
                        placeholder="选项名（如：大份）"
                        className="flex-1 h-9 px-3 rounded-lg border border-zinc-300 bg-white text-sm"
                      />
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="text-xs text-zinc-500">加价¥</span>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={
                            opt.priceDeltaCents
                              ? formatYuanInput(opt.priceDeltaCents)
                              : "0"
                          }
                          onChange={(e) =>
                            updateSpecOption(
                              gi,
                              oi,
                              "priceDeltaCents",
                              e.target.value
                            )
                          }
                          className="w-16 h-9 px-2 rounded-lg border border-zinc-300 bg-white text-sm font-bold"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => removeSpecOption(gi, oi)}
                        className="p-2 text-zinc-400 hover:text-red-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => addSpecOption(gi)}
                    className="text-xs font-bold text-red-700 inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    增加选项
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* 初始估清状态 */}
          <label className="flex items-center gap-2.5 text-sm font-bold text-zinc-700">
            <input
              type="checkbox"
              checked={isSoldOut}
              onChange={(e) => setIsSoldOut(e.target.checked)}
              className="w-5 h-5 accent-red-700"
            />
            当前标记为“已估清（售罄）”
          </label>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-300 p-3 text-sm font-bold text-red-700">
              {error}
            </div>
          )}

          <div className="pt-2 flex gap-3">
            <button
              type="button"
              onClick={onClose}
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
              {saving ? "保存中..." : "保存菜品"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

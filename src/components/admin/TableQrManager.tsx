"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { Plus, Download, Trash2, ExternalLink, Loader2 } from "lucide-react";
import type { DiningTable } from "@/types";

type TableWithStats = DiningTable & { open_order_count?: number };

interface TableQrManagerProps {
  initialTables: TableWithStats[];
}

async function renderLabeledQrPng(
  url: string,
  tableName: string
): Promise<string> {
  const qrDataUrl = await QRCode.toDataURL(url, {
    width: 360,
    margin: 2,
    color: {
      dark: "#18181b",
      light: "#ffffff",
    },
  });

  // 在 Canvas 上拼接高对比度桌牌样式，方便打印直接贴桌
  const canvas = document.createElement("canvas");
  canvas.width = 440;
  canvas.height = 540;
  const ctx = canvas.getContext("2d");
  if (!ctx) return qrDataUrl;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // 顶部红色标题带
  ctx.fillStyle = "#b91c1c";
  ctx.fillRect(0, 0, canvas.width, 84);

  ctx.fillStyle = "#fef3c7";
  ctx.font = "bold 32px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`吾家小馆 · ${tableName}`, canvas.width / 2, 54);

  // 绘制二维码
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = (e) => reject(e);
    img.src = qrDataUrl;
  });
  ctx.drawImage(img, 40, 102, 360, 360);

  // 底部提示文字
  ctx.fillStyle = "#18181b";
  ctx.font = "bold 24px sans-serif";
  ctx.fillText("微信 / 手机扫码点菜", canvas.width / 2, 500);

  ctx.fillStyle = "#71717a";
  ctx.font = "14px sans-serif";
  ctx.fillText(url, canvas.width / 2, 526);

  return canvas.toDataURL("image/png");
}

export function TableQrManager({ initialTables }: TableQrManagerProps) {
  const [tables, setTables] = useState<TableWithStats[]>(initialTables);
  const [newName, setNewName] = useState("");
  const [newCapacity, setNewCapacity] = useState("4");
  const [creating, setCreating] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");
  const [qrMap, setQrMap] = useState<Record<number, string>>({});

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    if (!origin) return;
    let cancelled = false;

    const buildAll = async () => {
      const next: Record<number, string> = {};
      for (const t of tables) {
        const targetUrl = `${origin}/m/${t.id}`;
        try {
          next[t.id] = await renderLabeledQrPng(targetUrl, t.name);
        } catch {
          // ignore
        }
      }
      if (!cancelled) setQrMap(next);
    };

    buildAll();
    return () => {
      cancelled = true;
    };
  }, [origin, tables]);

  const reloadTables = async () => {
    const res = await fetch("/api/admin/tables", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setTables(data.tables ?? []);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      setErrMsg("请输入桌号名称，例如：5号桌 或 包间C");
      return;
    }

    setCreating(true);
    setErrMsg(null);
    try {
      const res = await fetch("/api/admin/tables", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          capacity: Number(newCapacity) || 4,
          sortOrder: tables.length + 1,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setErrMsg(data?.error || "新增桌台失败");
        return;
      }
      setNewName("");
      setNewCapacity("4");
      await reloadTables();
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (table: TableWithStats) => {
    if (!window.confirm(`确定删除桌台「${table.name}」吗？`)) return;
    const res = await fetch(`/api/admin/tables/${table.id}`, {
      method: "DELETE",
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      alert(data?.error || "删除失败");
      return;
    }
    setTables((prev) => prev.filter((t) => t.id !== table.id));
  };

  const handleDownload = (table: TableWithStats) => {
    const png = qrMap[table.id];
    if (!png) return;
    const a = document.createElement("a");
    a.href = png;
    a.download = `点菜二维码-${table.name}.png`;
    a.click();
  };

  return (
    <div className="space-y-4">
      {/* 新增桌台表单 */}
      <form
        onSubmit={handleCreate}
        className="bg-white rounded-2xl border border-zinc-200 p-4 shadow-xs space-y-3"
      >
        <div>
          <h1 className="text-lg font-extrabold text-zinc-900">
            桌台与点菜二维码管理
          </h1>
          <p className="text-xs text-zinc-500">
            每张桌台自动生成带桌号标题的 PNG 二维码，可直接打印贴桌使用
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="新桌号名称（如：5号桌、包间C）"
            className="flex-1 min-w-[180px] h-11 px-3.5 rounded-xl border border-zinc-300 text-sm font-bold focus:outline-none focus:border-red-700"
          />
          <input
            type="number"
            min="1"
            max="50"
            value={newCapacity}
            onChange={(e) => setNewCapacity(e.target.value)}
            placeholder="人数"
            className="w-24 h-11 px-3 rounded-xl border border-zinc-300 text-sm font-bold"
          />
          <button
            type="submit"
            disabled={creating}
            className="h-11 px-5 rounded-xl bg-red-700 text-white text-sm font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            {creating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Plus className="w-5 h-5" />
            )}
            新增桌台
          </button>
        </div>

        {errMsg && <p className="text-xs font-bold text-red-700">{errMsg}</p>}
      </form>

      {/* 桌台二维码卡片网格 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {tables.map((table) => {
          const qrPng = qrMap[table.id];
          const pathUrl = `/m/${table.id}`;
          return (
            <div
              key={table.id}
              className="bg-white rounded-3xl border border-zinc-200 p-4 shadow-xs flex flex-col items-center gap-3"
            >
              <div className="w-full flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-extrabold text-zinc-900">
                    {table.name}
                  </h3>
                  <div className="text-xs text-zinc-500">
                    建议 {table.capacity} 人座 · 路径 {pathUrl}
                  </div>
                </div>
                {(table.open_order_count ?? 0) > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-xs font-extrabold">
                    用餐中
                  </span>
                )}
              </div>

              <div className="w-52 aspect-[440/540] rounded-2xl border border-zinc-200 overflow-hidden bg-zinc-50 flex items-center justify-center">
                {qrPng ? (
                  <img
                    src={qrPng}
                    alt={`${table.name} 点菜二维码`}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <Loader2 className="w-6 h-6 animate-spin text-zinc-400" />
                )}
              </div>

              <div className="w-full grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={!qrPng}
                  onClick={() => handleDownload(table)}
                  className="h-11 rounded-xl bg-red-700 text-white text-sm font-extrabold inline-flex items-center justify-center gap-1.5 active:scale-95 disabled:opacity-50"
                >
                  <Download className="w-4 h-4" />
                  下载 PNG
                </button>
                <Link
                  href={pathUrl}
                  target="_blank"
                  className="h-11 rounded-xl bg-zinc-900 text-white text-sm font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <ExternalLink className="w-4 h-4" />
                  扫码预览
                </Link>
              </div>

              <button
                type="button"
                onClick={() => handleDelete(table)}
                className="text-xs font-bold text-zinc-400 hover:text-red-700 inline-flex items-center gap-1 pt-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                删除该桌台
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

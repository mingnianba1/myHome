"use client";

import { useRef, useState } from "react";
import { Camera, Loader2, Trash2 } from "lucide-react";

interface ImageUploaderProps {
  value: string | null;
  onChange: (nextUrl: string | null) => void;
  label?: string;
}

export function ImageUploader({
  value,
  onChange,
  label = "菜品照片（支持拍照或相册上传）",
}: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setErrMsg("图片超过 5MB，请选择更小的照片");
      e.target.value = "";
      return;
    }

    setUploading(true);
    setErrMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", file);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setErrMsg(data?.error || "上传失败，请重试");
        return;
      }
      onChange(data.url);
    } catch {
      setErrMsg("网络错误，上传未完成");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  return (
    <div className="space-y-2">
      <div className="text-sm font-bold text-zinc-800">{label}</div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="flex items-center gap-3">
        <div className="w-24 h-24 rounded-2xl border-2 border-dashed border-zinc-300 bg-zinc-50 overflow-hidden flex items-center justify-center shrink-0">
          {value ? (
            <img
              src={value}
              alt="已上传图片预览"
              className="w-full h-full object-cover"
            />
          ) : (
            <Camera className="w-8 h-8 text-zinc-400" />
          )}
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="h-11 px-4 rounded-xl bg-zinc-900 text-white text-sm font-bold inline-flex items-center gap-2 active:scale-95 disabled:opacity-60"
          >
            {uploading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Camera className="w-4 h-4" />
            )}
            {uploading ? "上传中..." : value ? "重新拍照/换图" : "拍照或选图"}
          </button>

          {value && (
            <button
              type="button"
              onClick={() => onChange(null)}
              className="h-9 px-3 rounded-xl border border-zinc-300 text-zinc-600 text-xs font-bold inline-flex items-center gap-1 w-fit"
            >
              <Trash2 className="w-3.5 h-3.5" />
              移除图片
            </button>
          )}
        </div>
      </div>

      {errMsg && <p className="text-xs font-bold text-red-700">{errMsg}</p>}
    </div>
  );
}

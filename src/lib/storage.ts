import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

export interface UploadResult {
  url: string;
  filename: string;
  size: number;
  mimeType: string;
}

export interface StorageProvider {
  saveImage(file: File): Promise<UploadResult>;
}

const ALLOWED_MIME_TYPES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/avif": ".avif",
};

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

export function validateImageFile(file: File): { ext: string; mimeType: string } {
  const mimeType = file.type.toLowerCase();
  const ext = ALLOWED_MIME_TYPES[mimeType];
  if (!ext) {
    throw new Error("仅支持 JPG、PNG、WebP、GIF、AVIF 格式的图片");
  }
  if (file.size <= 0) {
    throw new Error("上传的文件为空");
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error("图片大小不能超过 5MB");
  }
  return { ext, mimeType };
}

class LocalPublicStorage implements StorageProvider {
  private uploadDir = path.join(process.cwd(), "public", "uploads");

  async saveImage(file: File): Promise<UploadResult> {
    const { ext, mimeType } = validateImageFile(file);
    await mkdir(this.uploadDir, { recursive: true });

    const randomHex = crypto.randomBytes(6).toString("hex");
    const filename = `${Date.now()}-${randomHex}${ext}`;
    const fullPath = path.join(this.uploadDir, filename);

    const bytes = new Uint8Array(await file.arrayBuffer());
    await writeFile(fullPath, bytes);

    return {
      url: `/api/uploads/${filename}`,
      filename,
      size: file.size,
      mimeType,
    };
  }
}

/**
 * 存储服务单例：
 * 本地开发默认写入 public/uploads/，未来可替换为 Aliyun OSS / Vercel Blob / S3 实现。
 */
export const storage: StorageProvider = new LocalPublicStorage();

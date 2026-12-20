import type { SelectedSpec } from "@/types";

export function formatPrice(cents: number): string {
  const yuan = cents / 100;
  if (Number.isInteger(yuan)) {
    return `¥${yuan}`;
  }
  return `¥${yuan.toFixed(2)}`;
}

export function formatYuanInput(cents: number): string {
  return (cents / 100).toFixed(cents % 100 === 0 ? 0 : 2);
}

export function parseYuanToCents(input: string | number): number {
  const n = typeof input === "number" ? input : Number(String(input).trim());
  if (!Number.isFinite(n) || n < 0) return -1;
  return Math.round(n * 100);
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const pad = (v: number) => String(v).padStart(2, "0");
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function generateOrderNo(): string {
  const now = new Date();
  const pad = (v: number) => String(v).padStart(2, "0");
  const datePart = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(
    now.getDate()
  )}`;
  const timePart = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(
    now.getSeconds()
  )}`;
  const rand = String(Math.floor(100 + Math.random() * 900));
  return `${datePart}-${timePart}-${rand}`;
}

export function buildCartKey(
  dishId: number,
  selectedSpecs: SelectedSpec[]
): string {
  if (!selectedSpecs || selectedSpecs.length === 0) {
    return String(dishId);
  }
  const normalized = [...selectedSpecs]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((s) => `${s.name}:${s.option}`)
    .join("|");
  return `${dishId}__${normalized}`;
}

export function formatSelectedSpecs(specs: SelectedSpec[]): string {
  if (!specs || specs.length === 0) return "";
  return specs.map((s) => s.option).join(" / ");
}

"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ClipboardList,
  UtensilsCrossed,
  Award,
  QrCode,
  LogOut,
  Store,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/admin/orders", label: "接单看板", icon: ClipboardList },
  { href: "/admin/menu", label: "菜品估清", icon: UtensilsCrossed },
  { href: "/admin/recommendations", label: "酒席推荐", icon: Award },
  { href: "/admin/tables", label: "桌台码", icon: QrCode },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  // 登录页不展示管理导航栏
  if (pathname === "/admin/login") {
    return <>{children}</>;
  }

  const handleLogout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    router.replace("/admin/login");
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-zinc-100 pb-22 md:pb-8">
      {/* 顶部栏 */}
      <header className="sticky top-0 z-30 bg-zinc-900 text-white shadow-md">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-red-700 text-amber-200 flex items-center justify-center">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <div className="text-base font-extrabold leading-tight">
                吾家小馆 · 商家端
              </div>
            </div>
          </div>

          {/* 平板/桌面横向导航 */}
          <nav className="hidden md:flex items-center gap-1.5">
            {NAV_ITEMS.map((item) => {
              const active = pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-3.5 py-2 rounded-xl text-sm font-bold flex items-center gap-1.5 transition ${
                    active
                      ? "bg-red-700 text-white"
                      : "text-zinc-300 hover:bg-zinc-800"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold"
          >
            <LogOut className="w-4 h-4" />
            退出
          </button>
        </div>
      </header>

      {/* 页面主体 */}
      <main className="max-w-5xl mx-auto p-4">{children}</main>

      {/* 手机端底部大按钮导航栏 */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-zinc-200 shadow-[0_-4px_12px_rgba(0,0,0,0.06)]">
        <div className="grid grid-cols-4">
          {NAV_ITEMS.map((item) => {
            const active = pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`py-2.5 flex flex-col items-center justify-center gap-1 text-xs font-extrabold transition ${
                  active ? "text-red-700 bg-red-50/70" : "text-zinc-500"
                }`}
              >
                <Icon className="w-6 h-6" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

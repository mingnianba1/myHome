import Link from "next/link";
import { UtensilsCrossed, Store, QrCode, ArrowRight } from "lucide-react";

export default function HomePage() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-6 bg-gradient-to-b from-red-50 to-[#faf8f5]">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-lg border border-red-100 p-7 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-red-700 text-amber-200 flex items-center justify-center shadow-md">
            <UtensilsCrossed className="w-9 h-9" />
          </div>
          <h1 className="text-2xl font-extrabold text-zinc-900">
            吾家小馆 · 扫码点菜
          </h1>
          <p className="text-sm text-zinc-600">
            极简高对比度移动端扫码点菜与商家手机端接单系统
          </p>
        </div>

        <div className="space-y-3">
          <Link
            href="/m/1"
            className="flex items-center justify-between w-full p-4 rounded-2xl bg-red-700 text-white font-bold text-lg shadow-sm active:scale-[0.99] transition"
          >
            <span className="flex items-center gap-3">
              <QrCode className="w-6 h-6 text-amber-200" />
              <span>顾客端演示（1号桌）</span>
            </span>
            <ArrowRight className="w-5 h-5" />
          </Link>

          <Link
            href="/admin/orders"
            className="flex items-center justify-between w-full p-4 rounded-2xl bg-zinc-900 text-white font-bold text-lg shadow-sm active:scale-[0.99] transition"
          >
            <span className="flex items-center gap-3">
              <Store className="w-6 h-6 text-amber-300" />
              <span>商家管理后台</span>
            </span>
            <ArrowRight className="w-5 h-5" />
          </Link>
        </div>

        <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-950 leading-relaxed">
          <p className="font-bold mb-1">快捷入口提示：</p>
          <p>• 顾客扫码地址：<code>/m/[桌号ID]</code>（如 <code>/m/1</code>、<code>/m/5</code>）</p>
          <p>• 商家后台登录：<code>/admin/login</code>（默认密码见 <code>.env.local</code>）</p>
        </div>
      </div>
    </main>
  );
}

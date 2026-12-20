"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Store, Lock, Loader2 } from "lucide-react";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/admin/orders";

  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      setError("请输入后台管理密码");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || "密码错误，请重新输入");
        return;
      }
      router.replace(nextPath.startsWith("/admin") ? nextPath : "/admin/orders");
      router.refresh();
    } catch {
      setError("网络异常，请稍后重试");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center p-5 bg-gradient-to-b from-zinc-900 to-zinc-800">
      <div className="w-full max-w-sm bg-white rounded-3xl shadow-2xl p-7 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-red-700 text-amber-200 flex items-center justify-center shadow-md">
            <Store className="w-9 h-9" />
          </div>
          <h1 className="text-2xl font-extrabold text-zinc-900">
            商家手机端后台
          </h1>
          <p className="text-sm text-zinc-500">
            请输入店长管理密码登录接单与管菜
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="admin-password"
              className="block text-sm font-bold text-zinc-800"
            >
              管理密码
            </label>
            <div className="relative">
              <Lock className="w-5 h-5 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="admin-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="请输入密码"
                autoComplete="current-password"
                className="w-full h-13 pl-11 pr-4 rounded-2xl border-2 border-zinc-300 text-lg font-bold tracking-widest focus:outline-none focus:border-red-700"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-300 px-3.5 py-2.5 text-sm font-bold text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-13 rounded-2xl bg-red-700 text-white text-lg font-extrabold shadow-md flex items-center justify-center gap-2 disabled:opacity-60 active:scale-[0.98] transition"
          >
            {loading && <Loader2 className="w-5 h-5 animate-spin" />}
            {loading ? "验证中..." : "进入商家后台"}
          </button>
        </form>
      </div>
    </main>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-zinc-900" />}>
      <LoginForm />
    </Suspense>
  );
}

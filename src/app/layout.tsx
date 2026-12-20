import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "吾家小馆 · 扫码点菜系统",
  description: "小型实体饭店移动端扫码点菜与商家手机接单系统",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#b91c1c",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen antialiased text-zinc-900 bg-[#faf8f5]">
        {children}
      </body>
    </html>
  );
}

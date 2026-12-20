import Link from "next/link";
import {
  getActiveTableById,
  getCustomerMenuData,
  getOpenOrdersByTable,
} from "@/lib/queries";
import { MenuClient } from "@/components/customer/MenuClient";

export const dynamic = "force-dynamic";

export default async function CustomerMenuPage({
  params,
}: {
  params: Promise<{ tableId: string }>;
}) {
  const { tableId } = await params;
  const parsedId = Number(tableId);

  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    return <InvalidTableNotice />;
  }

  const table = await getActiveTableById(parsedId);
  if (!table) {
    return <InvalidTableNotice />;
  }

  const [menuData, openOrders] = await Promise.all([
    getCustomerMenuData(),
    getOpenOrdersByTable(table.id),
  ]);

  return (
    <MenuClient
      table={table}
      categories={menuData.categories}
      dishes={menuData.dishes}
      recommendations={menuData.recommendations}
      openOrderCount={openOrders.length}
    />
  );
}

function InvalidTableNotice() {
  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-[#faf8f5]">
      <div className="max-w-sm w-full bg-white rounded-3xl border border-zinc-200 p-7 text-center space-y-4 shadow-sm">
        <h1 className="text-xl font-extrabold text-zinc-900">未找到对应桌号</h1>
        <p className="text-sm text-zinc-600">
          请重新扫描餐桌上的二维码，或联系店员确认桌号。
        </p>
        <Link
          href="/"
          className="inline-flex items-center justify-center h-11 px-5 rounded-xl bg-red-700 text-white font-bold"
        >
          返回首页
        </Link>
      </div>
    </main>
  );
}

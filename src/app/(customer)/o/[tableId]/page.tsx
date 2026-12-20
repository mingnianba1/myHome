import Link from "next/link";
import { getActiveTableById, getOpenOrdersByTable } from "@/lib/queries";
import { TableOrdersClient } from "@/components/customer/TableOrdersClient";

export const dynamic = "force-dynamic";

export default async function CustomerTableOrdersPage({
  params,
  searchParams,
}: {
  params: Promise<{ tableId: string }>;
  searchParams: Promise<{ justOrdered?: string }>;
}) {
  const { tableId } = await params;
  const { justOrdered } = await searchParams;
  const parsedId = Number(tableId);

  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    return <InvalidTableNotice />;
  }

  const table = await getActiveTableById(parsedId);
  if (!table) {
    return <InvalidTableNotice />;
  }

  const orders = await getOpenOrdersByTable(table.id);

  return (
    <TableOrdersClient
      table={table}
      initialOrders={orders}
      justOrdered={justOrdered === "1"}
    />
  );
}

function InvalidTableNotice() {
  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-[#faf8f5]">
      <div className="max-w-sm w-full bg-white rounded-3xl border border-zinc-200 p-7 text-center space-y-4 shadow-sm">
        <h1 className="text-xl font-extrabold text-zinc-900">无效的桌号</h1>
        <p className="text-sm text-zinc-600">
          请重新扫描餐桌上的二维码查看本桌订单。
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

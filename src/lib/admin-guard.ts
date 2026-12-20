import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from "@/lib/auth";

export async function requireAdminApi(): Promise<NextResponse | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  const ok = await verifyAdminSessionToken(token);
  if (!ok) {
    return NextResponse.json(
      { error: "未登录或登录已过期，请重新登录" },
      { status: 401 }
    );
  }
  return null;
}

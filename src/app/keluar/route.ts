import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/session";

// Dipakai jika sesi menunjuk ke pengguna yang sudah tidak ada (misalnya datanya dihapus).
export function GET(req: NextRequest) {
  const res = NextResponse.redirect(new URL("/masuk", req.nextUrl));
  res.cookies.delete(SESSION_COOKIE);
  return res;
}

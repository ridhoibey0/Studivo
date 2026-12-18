import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

// Pemeriksaan optimistis: hanya membaca cookie sesi, tanpa database.
// Pemeriksaan sebenarnya tetap dilakukan di Data Access Layer (src/lib/dal.ts).

const LINDUNGI = ["/checkin", "/rencana", "/dashboard", "/riwayat", "/kalender", "/pengaturan"];

async function sesiValid(token: string | undefined) {
  if (!token || !process.env.SESSION_SECRET) return false;
  try {
    await jwtVerify(token, new TextEncoder().encode(process.env.SESSION_SECRET), { algorithms: ["HS256"] });
    return true;
  } catch {
    return false;
  }
}

export async function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const login = await sesiValid(req.cookies.get("studivo_session")?.value);

  if (!login && LINDUNGI.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    const url = new URL("/masuk", req.nextUrl);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  if (login && pathname === "/masuk") {
    return NextResponse.redirect(new URL("/dashboard", req.nextUrl));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/checkin/:path*", "/rencana/:path*", "/dashboard/:path*", "/riwayat/:path*", "/kalender/:path*", "/pengaturan/:path*", "/masuk"],
};

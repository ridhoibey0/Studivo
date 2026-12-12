"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Simpan zona waktu browser di cookie supaya server tahu "hari ini" dan "jam sekarang"
// milik pengguna, bukan milik server (Vercel berjalan di UTC).
export function TzSync() {
  const router = useRouter();
  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const current = document.cookie.match(/(?:^|; )studivo_tz=([^;]*)/)?.[1];
    if (tz && decodeURIComponent(current ?? "") !== tz) {
      document.cookie = `studivo_tz=${encodeURIComponent(tz)}; path=/; max-age=31536000; samesite=lax`;
      // Muat ulang data server sekali dengan zona waktu yang benar.
      // Server memakai WIB sebagai bawaan, jadi muat ulang hanya bila zona waktunya berbeda.
      if (current || tz !== "Asia/Jakarta") router.refresh();
    }
  }, [router]);
  return null;
}

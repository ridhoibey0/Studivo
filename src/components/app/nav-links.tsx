"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ComponentType } from "react";
import { toMin } from "@/lib/time";
import { IconCheckin, IconDashboard, IconGear, IconKalender, IconRencana, IconRiwayat, IconTentang, IconTimer } from "./icons";

type Item = { href: string; label: string; pendek: string; Icon: ComponentType<{ className?: string }> };

/** Dashboard di atas sebagai halaman utama, lalu fitur sesuai urutan malam, lalu riwayat. Pengaturan dipisah karena bukan bagian dari alur. */
const ALUR: Item[] = [
  { href: "/dashboard", label: "Dashboard", pendek: "Dashboard", Icon: IconDashboard },
  { href: "/checkin", label: "Check-in", pendek: "Check-in", Icon: IconCheckin },
  { href: "/rencana", label: "Rencana belajar", pendek: "Rencana", Icon: IconRencana },
  { href: "/rencana/sesi", label: "Timer fokus", pendek: "Timer", Icon: IconTimer },
  { href: "/kalender", label: "Kalender", pendek: "Kalender", Icon: IconKalender },
  { href: "/riwayat", label: "Riwayat", pendek: "Riwayat", Icon: IconRiwayat },
];
const PENGATURAN: Item = { href: "/pengaturan", label: "Pengaturan", pendek: "Pengaturan", Icon: IconGear };
const TENTANG: Item = { href: "/tentang", label: "Tentang Studivo", pendek: "Tentang", Icon: IconTentang };
const SEMUA = [...ALUR, PENGATURAN, TENTANG];

/** Tab bawah untuk ponsel dan tablet: enam fitur utama. Pengaturan lewat avatar di bilah atas. */
const TAB = ALUR;

/** Item aktif = href terpanjang yang cocok, supaya /rencana tidak ikut aktif di /rencana/sesi. */
function useActiveHref(hrefs: string[], alias: Record<string, string> = {}) {
  const path = usePathname();
  const cocok = (h: string) => path === h || path.startsWith(`${h}/`);
  const hit = [...hrefs, ...Object.keys(alias)].filter(cocok).sort((a, b) => b.length - a.length)[0];
  return hit ? (alias[hit] ?? hit) : undefined;
}

function SideLink({ item, on }: { item: Item; on: boolean }) {
  const { href, label, Icon } = item;
  return (
    <Link
      href={href}
      aria-current={on ? "page" : undefined}
      className={`flex h-12 items-center gap-3 rounded-xl px-3.5 text-[15px] transition-colors ${
        on ? "bg-sky font-semibold text-iris" : "font-medium text-ink-2 hover:bg-mist hover:text-ink"
      }`}
    >
      <Icon className={`size-5 shrink-0 ${on ? "text-iris" : "text-ink-2"}`} />
      {label}
    </Link>
  );
}

/** Sidebar untuk layar lebar. */
export function SideNav() {
  const active = useActiveHref(SEMUA.map((i) => i.href));
  return (
    <nav aria-label="Menu utama" className="px-3">
      <ul className="space-y-0.5">
        {ALUR.map((i) => (
          <li key={i.href}>
            <SideLink item={i} on={active === i.href} />
          </li>
        ))}
      </ul>
      <div className="my-3 border-t border-line" />
      <SideLink item={PENGATURAN} on={active === PENGATURAN.href} />
    </nav>
  );
}

/** Tautan Tentang di bagian bawah sidebar, di atas Keluar. */
export function SideTentang() {
  const active = useActiveHref(SEMUA.map((i) => i.href));
  return <SideLink item={TENTANG} on={active === TENTANG.href} />;
}

/** Sisa waktu sampai jam berhenti, dihitung di browser supaya ikut berjalan. */
export function SisaWaktu({ jam, className = "" }: { jam: string; className?: string }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);
  if (!now) return <span className="block h-5" aria-hidden />;
  const nowMin = now.getHours() * 60 + now.getMinutes();
  // Selisih maju 0 sampai 24 jam. Lebih dari 12 jam berarti jam berhenti malam ini sudah lewat
  // (misalnya pukul 00.49 dengan jam berhenti 22.30), bukan jam berhenti besok.
  const maju = (toMin(jam) - nowMin + 1440) % 1440;
  const sisa = maju > 12 * 60 ? maju - 1440 : maju;
  const j = Math.floor(sisa / 60);
  const m = sisa % 60;
  return (
    <span className={`block text-sm ${className}`}>
      {sisa <= 0 ? "Jam berhenti sudah lewat. Waktunya bersiap tidur." : `Masih ${j ? `${j} jam ` : ""}${m} menit lagi`}
    </span>
  );
}

/** Hitung mundur jj:mm:dd sampai jam berhenti. Berdetak tiap detik, tapi tidak dibacakan pembaca layar tiap detik. */
export function HitungMundur({ jam, className = "" }: { jam: string; className?: string }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  if (!now) return <span className={`block h-5 ${className}`} aria-hidden />;
  const detikNow = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  // Sama seperti SisaWaktu: lebih dari 12 jam ke depan berarti jam berhenti malam ini sudah lewat.
  const maju = (toMin(jam) * 60 - detikNow + 86400) % 86400;
  const sisa = maju > 12 * 3600 ? maju - 86400 : maju;
  if (sisa <= 0) return <span className={`block text-sm font-semibold text-berat ${className}`}>Jam berhenti sudah lewat. Waktunya bersiap tidur.</span>;
  const dua = (n: number) => String(n).padStart(2, "0");
  const teks = `${dua(Math.floor(sisa / 3600))}:${dua(Math.floor((sisa % 3600) / 60))}:${dua(sisa % 60)}`;
  return (
    <span role="timer" aria-label={`Sisa ${Math.floor(sisa / 3600)} jam ${Math.floor((sisa % 3600) / 60)} menit`} className={`block text-sm text-ink-2 ${className}`}>
      Hitung mundur <b className="font-bold tabular-nums text-ink">{teks}</b>
    </span>
  );
}

/** Tab bar bawah untuk ponsel dan tablet. */
export function BottomNav() {
  const active = useActiveHref(TAB.map((t) => t.href));
  return (
    <nav
      aria-label="Menu utama"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-2 pt-1.5 backdrop-blur lg:hidden"
      style={{ paddingBottom: "max(0.375rem, env(safe-area-inset-bottom))" }}
    >
      <ul className="mx-auto grid max-w-xl grid-cols-6">
        {TAB.map(({ href, pendek, Icon }) => {
          const on = active === href;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={on ? "page" : undefined}
                className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold transition-colors ${
                  on ? "text-iris" : "text-ink-2"
                }`}
              >
                <span className={`grid h-7 w-11 place-items-center rounded-full ${on ? "bg-iris/10" : ""}`}>
                  <Icon className="size-5" />
                </span>
                {pendek}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Jam dan tanggal di bilah atas, mengikuti zona waktu perangkat. Kosong sampai terpasang supaya tidak beda dengan HTML server. */
export function Jam() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = setInterval(tick, 15_000);
    return () => clearInterval(id);
  }, []);
  if (!now) return <span className="block h-7 w-40" aria-hidden />;
  const jam = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false }).format(now).replace(":", ".");
  const tgl = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long" }).format(now);
  return (
    <p className="flex items-baseline gap-2.5 whitespace-nowrap">
      <time className="text-xl font-extrabold tabular-nums tracking-tight text-ink sm:text-[22px]">{jam}</time>
      <span className="hidden text-sm text-ink-2 sm:inline">{tgl}</span>
    </p>
  );
}

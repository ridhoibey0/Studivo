import Image from "next/image";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { keluar } from "@/app/masuk/actions";
import { Logo, initials } from "@/components/ui";
import { getCurrentUser } from "@/lib/dal";
import { Asisten } from "./asisten";
import { IconGear, IconKeluar } from "./icons";
import { BottomNav, Jam, SideNav, SideTentang } from "./nav-links";
import { TzSync } from "./tz-sync";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <>
      <TzSync />
      <a href="#isi" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2">
        Lewati ke konten
      </a>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-line bg-white lg:flex">
        <div className="flex h-[72px] shrink-0 items-center px-6">
          <Link href="/" aria-label="Studivo, halaman depan" className="inline-flex min-h-11 items-center">
            <Logo tagline />
          </Link>
        </div>
        <div className="flex-1 overflow-y-auto pt-3">
          <SideNav />
        </div>
        <div className="space-y-0.5 border-t border-line p-3">
          <SideTentang />
          <form action={keluar}>
          <button
            type="submit"
            className="flex h-12 w-full items-center gap-3 rounded-xl px-3.5 text-[15px] font-medium text-ink-2 transition-colors hover:bg-mist hover:text-ink"
          >
            <IconKeluar className="size-5" />
            Keluar
          </button>
          </form>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 md:h-[72px] lg:px-8">
            <div className="flex min-w-0 items-center gap-4">
              <Link href="/" aria-label="Studivo, halaman depan" className="inline-flex min-h-11 shrink-0 items-center lg:hidden">
                <Logo />
              </Link>
              <Jam />
            </div>
            <Suspense fallback={<div className="h-11 w-28 animate-pulse rounded-xl bg-mist" />}>
              <UserArea />
            </Suspense>
          </div>
        </header>
        <main id="isi" className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-6 md:pt-8 lg:px-8 lg:pb-16">
          {children}
        </main>
      </div>
      <BottomNav />
      <Asisten />
    </>
  );
}

async function UserArea() {
  const user = await getCurrentUser();
  return (
    <div className="flex items-center gap-1.5">
      {user.isDemo && (
        <span
          title="Tujuh hari sebelum hari ini berisi data contoh. Check-in dan rencana hari ini bisa kamu isi sendiri."
          className="mr-1 hidden h-8 items-center gap-1.5 rounded-full border border-line bg-white px-3 text-xs font-semibold text-ink sm:inline-flex"
        >
          <Image src="/stiker/ikon-bintang.webp" alt="" width={71} height={71} className="size-4" />
          Data contoh
        </span>
      )}
      <Link
        href="/pengaturan"
        title="Pengaturan"
        className="hidden size-11 place-items-center rounded-xl border border-line text-ink-2 transition-colors hover:bg-mist hover:text-ink sm:grid lg:hidden"
      >
        <IconGear className="size-5" />
        <span className="sr-only">Pengaturan</span>
      </Link>
      <Link
        href="/pengaturan"
        className="flex min-h-11 items-center gap-3 rounded-xl py-0.5 pl-1 pr-2 transition-colors hover:bg-mist"
      >
        <span
          aria-hidden
          className="grid size-10 place-items-center rounded-xl bg-iris text-sm font-bold text-white"
        >
          {initials(user.nama)}
        </span>
        <span className="hidden text-left leading-tight md:block">
          <span className="block max-w-48 truncate text-sm font-semibold text-ink">{user.nama}</span>
          <span className="block max-w-48 truncate text-xs text-ink-2">{user.isDemo ? "Akun demo" : user.email}</span>
        </span>
        <span className="sr-only">Pengaturan akun {user.nama}</span>
      </Link>
      <form action={keluar} className="lg:hidden">
        <button
          type="submit"
          title="Keluar"
          className="grid size-11 place-items-center rounded-xl text-ink-2 transition-colors hover:bg-mist hover:text-ink"
        >
          <IconKeluar className="size-5" />
          <span className="sr-only">Keluar</span>
        </button>
      </form>
    </div>
  );
}

/** Judul halaman: judul tebal, subjudul abu (biasanya tanggal), aksi opsional di kanan. */
export function PageHead({
  label,
  title,
  children,
  action,
}: {
  label: string;
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 md:mb-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-ink text-balance sm:text-[34px]">{title}</h1>
          <p className="mt-1 text-[15px] text-ink-2">{label}</p>
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse rounded-2xl bg-slate-200/60 ${className}`} />;
}

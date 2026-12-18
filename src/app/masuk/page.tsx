import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { IconCheckin, IconRencana, IconTimer } from "@/components/app/icons";
import { Skeleton } from "@/components/app/shell";
import { TzSync } from "@/components/app/tz-sync";
import { Logo } from "@/components/ui";
import { AuthForms, DemoCard } from "./auth-forms";

export const metadata: Metadata = { title: "Masuk · Studivo" };

const POIN = [
  { icon: <IconCheckin />, judul: "Check-in sebelum belajar", isi: "Jam tidur, stres, dan tes reaksi singkat yang boleh dilewati. Hasilnya saran rencana biasa, ringan, atau paling ringan." },
  { icon: <IconRencana />, judul: "Rencana yang ikut hasil check-in", isi: "Kamu tulis tugas dan jam berhenti. Sesinya dibuat lebih pendek kalau ada tanda lelah." },
  { icon: <IconTimer />, judul: "Timer sesi dan jeda", isi: "Jalankan rencana dengan timer, lalu lihat pola 7 harinya di Riwayat." },
];

export default function MasukPage({ searchParams }: PageProps<"/masuk">) {
  return (
    <div className="min-h-dvh bg-bg lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <TzSync />

      <aside className="relative hidden bg-ink flex-col justify-between overflow-hidden p-10 text-white lg:flex xl:p-14">
        <Link href="/" className="w-fit" aria-label="Kembali ke halaman depan">
          <Logo onDark tagline />
        </Link>
        <div className="max-w-md">
          <h2 className="text-[34px] font-extrabold leading-tight tracking-tight">Atur belajar malam dari jam tidur dan tugasmu.</h2>
          <ul className="mt-8 space-y-5">
            {POIN.map((p) => (
              <li key={p.judul} className="flex gap-4">
                <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/10 ring-1 ring-white/15">
                  {p.icon}
                </span>
                <span>
                  <span className="block font-semibold">{p.judul}</span>
                  <span className="mt-0.5 block text-sm leading-relaxed text-slate-300">{p.isi}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-slate-400">Bukan alat medis. Hasilnya perkiraan dari aturan sederhana.</p>
      </aside>

      <main className="mx-auto flex w-full max-w-md flex-col justify-center px-4 py-8 sm:px-6 lg:py-12">
        <Link href="/" className="mb-8 w-fit lg:hidden" aria-label="Kembali ke halaman depan">
          <Logo tagline />
        </Link>
        <h1 className="text-[28px] font-extrabold leading-tight tracking-tight">Masuk ke Studivo</h1>
        <p className="mt-1 text-[15px] text-ink-2">Masuk dengan akunmu atau buat akun baru.</p>
        <div className="mt-6 space-y-4">
          <Suspense fallback={<FormsFallback />}>
            <Forms searchParams={searchParams} />
          </Suspense>
        </div>
      </main>
    </div>
  );
}

async function Forms({ searchParams }: { searchParams: PageProps<"/masuk">["searchParams"] }) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const demo = one(sp.demo) === "1";
  const next = one(sp.next);
  const forms = <AuthForms initialTab={one(sp.daftar) === "1" ? "daftar" : "masuk"} next={next} />;
  const atau = (
    <p className="flex items-center gap-3 text-sm text-ink-2">
      <span className="h-px flex-1 bg-line" />
      atau
      <span className="h-px flex-1 bg-line" />
    </p>
  );
  return demo ? (
    <>
      <DemoCard highlight />
      {atau}
      {forms}
    </>
  ) : (
    <>
      {forms}
      {atau}
      <DemoCard highlight={false} />
    </>
  );
}

function FormsFallback() {
  return (
    <>
      <Skeleton className="h-80" />
      <Skeleton className="h-40" />
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { IconCheck, IconCheckin, IconKalender, IconRencana, IconShield, IconUser } from "@/components/app/icons";
import { PageHead, Skeleton } from "@/components/app/shell";
import { Alert, CardTitle, IconChip, btn, type Tone } from "@/components/ui";
import { countRiwayatJeda, getCurrentUser, getDataCounts, getTimeZone } from "@/lib/dal";
import { DeleteData } from "./delete-data";
import { JamTidur } from "./jam-tidur";
import { RiwayatJeda } from "./riwayat-jeda";

export const metadata: Metadata = { title: "Pengaturan · Studivo" };

export default function PengaturanPage() {
  return (
    <>
      <PageHead label="Akun, jam tidur, dan data yang tersimpan" title="Pengaturan" />
      <Suspense fallback={<PengaturanSkeleton />}>
        <PengaturanContent />
      </Suspense>
    </>
  );
}

async function PengaturanContent() {
  const [user, tz, jumlah, riwayatJeda] = await Promise.all([getCurrentUser(), getTimeZone(), getDataCounts(), countRiwayatJeda()]);
  const terdaftar = new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: tz }).format(user.createdAt);

  const data: { label: string; n: number; icon: ReactNode; tone: Tone }[] = [
    { label: "Check-in", n: jumlah.checkin, icon: <IconCheckin />, tone: "blue" },
    { label: "Rencana", n: jumlah.rencana, icon: <IconRencana />, tone: "violet" },
    { label: "Umpan balik", n: jumlah.umpanBalik, icon: <IconCheck />, tone: "green" },
    { label: "Tugas", n: jumlah.tugas, icon: <IconKalender />, tone: "amber" },
  ];

  return (
    <div className="grid max-w-4xl gap-5 md:grid-cols-2">
      <section aria-labelledby="akun-judul" className="card p-6">
        <CardTitle id="akun-judul" icon={<IconUser />} tone="violet" title="Akun" sub={user.isDemo ? "Akun demo, dipakai bersama" : "Data untuk masuk"} />
        <dl className="mt-4 divide-y divide-line text-[15px]">
          <Baris label="Nama panggilan" nilai={user.nama} />
          <Baris label="Email" nilai={user.email} />
          <Baris label="Terdaftar" nilai={terdaftar} />
        </dl>
        {user.isDemo && (
          <Alert tone="amber" className="mt-4">
            Data 7 hari terakhir di akun ini adalah data contoh. Studivo mengisinya ulang tiap hari.
          </Alert>
        )}
      </section>

      <section aria-labelledby="zona-judul" className="card p-6">
        <CardTitle id="zona-judul" icon={<IconClock />} tone="blue" title="Zona waktu" sub="Diambil dari perangkatmu" />
        <p className="mt-5 text-xl font-bold">{tz}</p>
        <p className="mt-2 text-sm leading-relaxed text-ink-2">
          Studivo memakainya untuk menentukan tanggal check-in dan jam berhenti di rencana.
        </p>
      </section>

      <JamTidur jamBangun={user.jamBangun} targetTidurMenit={user.targetTidurMenit} />

      <section aria-labelledby="data-judul" className="card p-6 md:col-span-2">
        <CardTitle id="data-judul" icon={<IconShield />} tone="teal" title="Data yang tersimpan" sub="Semua milik akun ini" />
        <dl className="mt-5 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
          {data.map((x) => (
            <div key={x.label} className="flex items-center gap-3 rounded-xl border border-line p-3.5">
              <IconChip tone={x.tone} size="sm">
                {x.icon}
              </IconChip>
              <div className="flex flex-col-reverse">
                <dt className="text-xs text-ink-2">{x.label}</dt>
                <dd className="text-xl font-extrabold tabular-nums">{x.n}</dd>
              </div>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-sm leading-relaxed text-ink-2">
          Penyedia AI hanya menerima jadwal tugas yang sudah dihitung, jam, dan jenis rencanamu. Nama dan email tidak ikut dikirim.{" "}
          <Link href="/tentang#privasi" className="font-medium text-iris underline-offset-2 hover:underline">
            Rincian privasi
          </Link>
        </p>
        <div className="mt-5 flex flex-col gap-3 rounded-xl bg-mist p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold">Unduh datamu</p>
            <p className="mt-0.5 text-[13px] leading-relaxed text-ink-2">
              File CSV: satu baris per hari check-in, dan satu file terpisah untuk daftar tugas. Bisa dibuka di Excel atau Google Sheets.
            </p>
          </div>
          {jumlah.checkin > 0 || jumlah.tugas > 0 ? (
            <div className="flex shrink-0 flex-wrap gap-2">
              {jumlah.checkin > 0 && (
                <a href="/pengaturan/unduh" download className={btn("secondary", "md")}>
                  <IconDownload />
                  Unduh check-in
                </a>
              )}
              {jumlah.tugas > 0 && (
                <a href="/pengaturan/unduh/tugas" download className={btn("secondary", "md")}>
                  <IconDownload />
                  Unduh tugas
                </a>
              )}
            </div>
          ) : (
            <p className="text-[13px] text-ink-2">Belum ada check-in atau tugas untuk diunduh.</p>
          )}
        </div>
        <RiwayatJeda jumlah={riwayatJeda} isDemo={user.isDemo} />
      </section>

      <div className="md:col-span-2">
        <DeleteData isDemo={user.isDemo} />
      </div>
    </div>
  );
}

const IconDownload = ({ className = "size-4" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
    <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
  </svg>
);

const IconClock =({ className = "size-5" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
);

function Baris({ label, nilai }: { label: string; nilai: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2.5">
      <dt className="text-sm text-ink-2">{label}</dt>
      <dd className="min-w-0 break-all font-semibold">{nilai}</dd>
    </div>
  );
}

function PengaturanSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat pengaturan" className="grid max-w-4xl gap-5 md:grid-cols-2">
      <Skeleton className="h-56" />
      <Skeleton className="h-56" />
      <Skeleton className="h-40 md:col-span-2" />
    </div>
  );
}

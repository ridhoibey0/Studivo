import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { IconCheck, IconChevronKanan, IconChevronKiri, IconList, IconPlus } from "@/components/app/icons";
import { PageHead, Skeleton } from "@/components/app/shell";
import { CardTitle, Pill, SampleTag } from "@/components/ui";
import { getCurrentUser, getNow, getRencanaRentang, getTimeZone, getToday, getTugasSaya } from "@/lib/dal";
import { jamBerhentiDari } from "@/lib/fatigue";
import { bacaSesi } from "@/lib/pola-sesi";
import { bacaHasil } from "@/lib/plan/hasil";
import { seninDari, susunMinggu, tenggatDari, type RencanaKalender } from "@/lib/plan/tersimpan";
import { labelTenggat } from "@/lib/plan/tugas";
import { addDays, formatTanggal, localTime, toMin } from "@/lib/time";
import { MingguGrid } from "./minggu-grid";
import { AksiTugas, TambahTugasForm } from "./tugas-form";

export const metadata: Metadata = { title: "Kalender · Studivo" };

type Props = { searchParams: Promise<{ minggu?: string | string[] }> };

export default function KalenderPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<KalenderSkeleton />}>
      <KalenderContent searchParams={searchParams} />
    </Suspense>
  );
}

const TANGGAL_RE = /^\d{4}-\d{2}-\d{2}$/;
const lama = (m: number) => (m < 60 ? `${m} menit` : m % 60 ? `${Math.floor(m / 60)} jam ${m % 60} menit` : `${m / 60} jam`);

async function KalenderContent({ searchParams }: Props) {
  const today = await getToday();
  const selesaiSejak = new Date((await getNow()).getTime() - 7 * 86_400_000);
  const q = (await searchParams).minggu;
  const mingguIni = seninDari(today);
  const senin = typeof q === "string" && TANGGAL_RE.test(q) && !Number.isNaN(Date.parse(q)) ? seninDari(q) : mingguIni;
  const akhir = addDays(senin, 6);

  const [user, tugas, plans] = await Promise.all([
    getCurrentUser(),
    getTugasSaya({ dari: senin, sampai: akhir, selesaiSejak }),
    getRencanaRentang(senin, akhir),
  ]);

  // Rencana terakhir per malam (query sudah urut dari yang terbaru).
  const rencana: RencanaKalender[] = [];
  for (const p of plans) {
    const tanggal = p.checkin?.tanggal;
    const h = bacaHasil(p.hasil);
    if (!tanggal || !h || rencana.some((r) => r.tanggal === tanggal)) continue;
    rencana.push({ tanggal, jamBerhenti: p.jamBerhenti, sesi: h.rencana.sesi, aktual: bacaSesi(p.rekap?.sesi) });
  }
  const jamBawaan = user.jamBangun ? jamBerhentiDari(user.jamBangun, user.targetTidurMenit) : null;
  const hari = susunMinggu(senin, today, rencana, tugas, jamBawaan);
  const aktif = tugas.filter((t) => t.status === "aktif");
  // Yang baru ditandai selesai tetap terlihat 7 hari, supaya salah klik bisa dibatalkan.
  const selesai = tugas
    .filter((t) => t.status === "selesai" && t.selesaiPada && t.selesaiPada >= selesaiSejak)
    .sort((a, b) => (b.selesaiPada?.getTime() ?? 0) - (a.selesaiPada?.getTime() ?? 0));
  const jumlahTenggat = hari.reduce((a, h) => a + h.tenggat.filter((t) => t.status === "aktif").length, 0);
  // Daftar aktif memuat semua tugas aktif, jadi tenggat minggu berikutnya bisa dihitung tanpa query lagi.
  const tenggatBerikut = aktif.filter((t) => t.tenggatTanggal && t.tenggatTanggal > akhir && t.tenggatTanggal <= addDays(akhir, 7)).length;

  const rentang = `${formatTanggal(senin, false)} sampai ${formatTanggal(akhir, false)}`;
  const sekarangMin = toMin(localTime(await getTimeZone(), await getNow()));
  const nav = (
    <nav aria-label="Pilih minggu" className="flex items-center gap-2">
      <Pill href="/kalender" variant="secondary" size="sm" aria-current={senin === mingguIni ? "page" : undefined}>
        Hari ini
      </Pill>
      <Pill href={`/kalender?minggu=${addDays(senin, -7)}`} variant="secondary" size="sm" aria-label="Minggu lalu" title="Minggu lalu" className="w-11 !px-0">
        <IconChevronKiri className="size-5" />
      </Pill>
      <Pill href={`/kalender?minggu=${addDays(senin, 7)}`} variant="secondary" size="sm" aria-label="Minggu depan" title="Minggu depan" className="w-11 !px-0">
        <IconChevronKanan className="size-5" />
      </Pill>
    </nav>
  );

  return (
    <>
      <PageHead label={rentang} title="Kalender" action={nav}>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-ink-2">
          {jumlahTenggat ? `Minggu ini ada ${jumlahTenggat} tenggat yang belum selesai.` : "Minggu ini tidak ada tenggat yang belum selesai."}
          {tenggatBerikut > 0 && (
            <>
              {" "}
              <Link href={`/kalender?minggu=${addDays(senin, 7)}`} className="font-medium text-iris underline-offset-2 hover:underline">
                Minggu depan ada {tenggatBerikut} tenggat
              </Link>
              .
            </>
          )}
        </p>
      </PageHead>

      <section aria-label={`Minggu ${rentang}`}>
        <MingguGrid hari={hari} sekarangMin={sekarangMin} />
        <ul aria-label="Keterangan" className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-ink-2">
          <li className="flex items-center gap-2">
            <span aria-hidden className="size-3 rounded border border-iris/30 bg-sky" />
            Sesi direncanakan
          </li>
          <li className="flex items-center gap-2">
            <span aria-hidden className="size-3 rounded bg-iris" />
            Sesi tuntas
          </li>
          <li className="flex items-center gap-2">
            <span aria-hidden className="size-3 rounded bg-amber-100 ring-1 ring-amber-300" />
            Tenggat
          </li>
          <li className="flex items-center gap-2">
            <span aria-hidden className="w-4 border-t-2 border-dashed border-amber-500" />
            Jam berhenti, area bergaris untuk tidur
          </li>
        </ul>
        {!jamBawaan && (
          <p className="mt-3 text-[13px] text-ink-2">
            Isi jam bangun di{" "}
            <Link href="/pengaturan" className="font-medium text-iris underline-offset-2 hover:underline">
              Pengaturan
            </Link>
            {" "}supaya jam berhenti untuk malam berikutnya tampil di sini.
          </p>
        )}
      </section>

      <div className="mt-8 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="aktif-judul" className="card p-6 sm:p-7">
          <CardTitle
            id="aktif-judul"
            icon={<IconList />}
            tone="blue"
            title="Tugas aktif"
            sub="Muncul sebagai pilihan di Rencana belajar saat tenggatnya tinggal 3 hari atau kurang"
          />
          {aktif.length === 0 ? (
            <p className="mt-5 text-[15px] leading-relaxed text-ink-2">
              Belum ada tugas aktif. Tugas muncul di sini setelah kamu menyimpan rencana, atau tambahkan sendiri lewat formulir Tambah tugas.
            </p>
          ) : (
            <ul className="mt-5 divide-y divide-line rounded-xl border border-line">
              {aktif.map((t) => (
                <li key={t.id} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-[15px] font-semibold text-ink">
                      <span className="break-words">{t.judul}</span>
                      {t.dataContoh && <SampleTag />}
                    </p>
                    <p className="mt-0.5 text-[13px] text-ink-2">
                      {t.tenggatTanggal ? `Tenggat ${labelTenggat({ tenggat: tenggatDari(t) }, today)}` : "Tanpa tenggat"}, sisa sekitar{" "}
                      {lama(t.sisaMenit)}
                    </p>
                  </div>
                  <AksiTugas id={t.id} judul={t.judul} selesai={false} />
                </li>
              ))}
            </ul>
          )}
          {selesai.length > 0 && (
            <details className="mt-5">
              <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-iris">
                Selesai dalam 7 hari terakhir ({selesai.length})
              </summary>
              <ul className="mt-2 divide-y divide-line rounded-xl border border-line">
                {selesai.map((t) => (
                  <li key={t.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="flex min-w-0 items-center gap-2 text-[15px] text-ink-2">
                      <IconCheck className="size-4 shrink-0 text-green-600" />
                      <span className="break-words line-through decoration-ink-2/40">{t.judul}</span>
                    </p>
                    <AksiTugas id={t.id} judul={t.judul} selesai />
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>

        <section aria-labelledby="tambah-judul" className="card p-6 sm:p-7">
          <CardTitle id="tambah-judul" icon={<IconPlus />} tone="violet" title="Tambah tugas" sub="Catat tugas dengan tenggatnya, termasuk untuk minggu depan" />
          <div className="mt-5">
            <TambahTugasForm hariIni={today} />
          </div>
        </section>
      </div>
    </>
  );
}

function KalenderSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat kalender">
      <Skeleton className="mb-8 h-24 max-w-xl" />
      <Skeleton className="h-[30rem] rounded-2xl" />
      <div className="mt-8 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHead, Skeleton } from "@/components/app/shell";
import { IconCheckin, IconTimer } from "@/components/app/icons";
import { CardTitle, LevelBadge, Pill } from "@/components/ui";
import {
  getCheckinOn,
  getCurrentUser,
  getLatestPlanFor,
  getNow,
  getRekapSince,
  getRencanaMalamSebelumnya,
  getTimeZone,
  getTugasSaya,
  getToday,
} from "@/lib/dal";
import { BREAK_MIN, jamBerhentiDari, SESSION_LIMIT_MIN } from "@/lib/fatigue";
import { bacaSesi } from "@/lib/pola-sesi";
import { tugasTertunda } from "@/lib/plan/bawa";
import { bacaHasil } from "@/lib/plan/hasil";
import { hitungKoreksi } from "@/lib/plan/koreksi";
import { gabungTertunda } from "@/lib/plan/tersimpan";
import { penyesuaianDariUmpan } from "@/lib/plan/umpan";
import { addDays, formatTanggal, fromMin, localDate, localTime, roundUpTo, toMin } from "@/lib/time";
import { RencanaWorkspace, type SaranJam, type SavedPlan } from "./rencana-workspace";

export const metadata: Metadata = { title: "Rencana belajar · Studivo" };

export default function RencanaPage() {
  return (
    <Suspense fallback={<RencanaSkeleton />}>
      <RencanaContent />
    </Suspense>
  );
}

async function RencanaContent() {
  const today = await getToday();
  const tz = await getTimeZone();
  const checkin = await getCheckinOn(today);

  if (!checkin) {
    return (
      <>
        <PageHead label={formatTanggal(today)} title="Rencana belajar" />
        <div className="card max-w-2xl p-6 sm:p-7">
          <CardTitle icon={<IconCheckin />} tone="violet" title="Check-in dulu" sub="Belum ada check-in hari ini" />
          <p className="mt-4 text-[15px] leading-relaxed text-ink">
            Panjang sesi dan jeda mengikuti hasil check-in hari ini. Isi check-in dulu, sekitar dua menit.
          </p>
          <Pill href="/checkin" size="lg" className="mt-6">
            Mulai check-in
          </Pill>
        </div>
      </>
    );
  }

  const plan = await getLatestPlanFor(checkin.id);
  const batas = SESSION_LIMIT_MIN[checkin.tingkatLelah];

  const user = await getCurrentUser();
  const jamSekarang = localTime(tz, await getNow());
  const nowMin = toMin(jamSekarang);
  // Jam berhenti bawaan dihitung mundur dari jam bangun. Tanpa jam bangun: 22.30,
  // atau 90 menit dari sekarang bila sudah lewat 21.00.
  const saran: SaranJam = user?.jamBangun
    ? { jam: jamBerhentiDari(user.jamBangun, user.targetTidurMenit), bangun: user.jamBangun, tidurMenit: user.targetTidurMenit }
    : {
        jam: nowMin >= 21 * 60 || nowMin < 4 * 60 ? fromMin(roundUpTo(nowMin + 90, 30)) : "22:30",
        bangun: null,
        tidurMenit: user?.targetTidurMenit ?? 480,
      };

  // Malam sebelumnya: tugas yang tertunda dan umpan balik yang dipakai menyesuaikan malam ini.
  const lalu = await getRencanaMalamSebelumnya(today, addDays(today, -3));
  const hLalu = lalu ? bacaHasil(lalu.hasil) : null;
  const dariMalam =
    lalu && hLalu && lalu.checkin
      ? tugasTertunda(
          {
            tanggal: lalu.checkin.tanggal,
            jamSusun: hLalu.jamSekarang,
            cerita: lalu.ceritaTugas,
            rencana: hLalu.rencana,
            tugas: hLalu.tugas,
            ditundaPenyesuaian: hLalu.penyesuaian.at(-1)?.ditunda ?? [],
            sesi: bacaSesi(lalu.rekap?.sesi),
          },
          today,
          jamSekarang,
        )
      : [];
  const [tugasSaya, rekap] = await Promise.all([getTugasSaya(), getRekapSince(addDays(today, -30))]);
  const tertunda = gabungTertunda(dariMalam, tugasSaya, lalu?.checkin?.tanggal ?? null, today, jamSekarang);
  // Koreksi perkiraan: waktu fokus dari timer dibanding perkiraan, untuk tugas yang selesai 30 hari terakhir.
  const koreksi = hitungKoreksi(
    tugasSaya
      .filter((t) => t.status === "selesai" && t.selesaiPada && localDate(tz, t.selesaiPada) >= addDays(today, -30))
      .map((t) => ({ judul: t.judul, estimasiMenit: t.estimasiMenit, dari: localDate(tz, t.createdAt), sampai: localDate(tz, t.selesaiPada!) })),
    rekap.flatMap((r) => {
      const sesi = bacaSesi(r.sesi);
      return r.plan.checkin && sesi ? [{ tanggal: r.plan.checkin.tanggal, sesi }] : [];
    }),
  );
  const adaptasi = penyesuaianDariUmpan(lalu?.feedback ?? null, checkin.tingkatLelah);
  const malamLalu = lalu?.checkin ? formatTanggal(lalu.checkin.tanggal) : null;

  let saved: SavedPlan | null = null;
  const h = plan ? bacaHasil(plan.hasil) : null;
  if (plan && h) {
    saved = {
      rencana: h.rencana,
      sumber: plan.sumber,
      alasanCadangan: h.alasanCadangan,
      jamSekarang: h.jamSekarang,
      jamBerhenti: plan.jamBerhenti,
      modeCukup: plan.modeCukup,
      ceritaTugas: plan.ceritaTugas,
      diubah: h.diubah,
      dibuat: localTime(tz, plan.createdAt).replace(":", "."),
      membantu: plan.feedback?.membantu ?? null,
      dariUmpan: h.dariUmpan,
    };
  }

  return (
    <>
      <PageHead label={formatTanggal(today)} title="Rencana belajar">
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-ink-2">
          <LevelBadge level={checkin.tingkatLelah} points={checkin.poin} />
          <span className="inline-flex items-center gap-1.5">
            <IconTimer className="size-4 text-ink-2" />
            <span>
              Sesi paling lama{" "}
              <b className="font-semibold tabular-nums text-ink">{batas} menit</b>, jeda {BREAK_MIN[checkin.tingkatLelah]} menit
            </span>
          </span>
          <Link href="/checkin" className="inline-flex min-h-11 items-center font-medium text-iris underline-offset-2 hover:underline">
            Lihat hasil check-in
          </Link>
        </div>
      </PageHead>
      <RencanaWorkspace
        level={checkin.tingkatLelah}
        batasSesi={batas}
        saran={saran}
        jamSekarang={jamSekarang}
        hariIni={today}
        saved={saved}
        tertunda={tertunda}
        malamLalu={malamLalu}
        adaptasi={adaptasi}
        koreksi={koreksi}
      />
    </>
  );
}

function RencanaSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat rencana">
      <Skeleton className="mb-10 h-28 max-w-2xl" />
      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Skeleton className="h-80" />
        <Skeleton className="h-80" />
      </div>
    </div>
  );
}

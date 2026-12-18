import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHead, Skeleton } from "@/components/app/shell";
import { IconList, IconTimer } from "@/components/app/icons";
import { CardTitle, Pill } from "@/components/ui";
import { getCheckinOn, getLatestPlanFor, getRiwayatJeda, getToday } from "@/lib/dal";
import { slowdownPct } from "@/lib/fatigue";
import { bacaSesi } from "@/lib/pola-sesi";
import { gabungRiwayat } from "@/lib/plan/jeda";
import { bacaHasil } from "@/lib/plan/hasil";
import { susunLangkah } from "@/lib/plan/timer";
import type { AlasanTidak } from "@/lib/plan/umpan";
import { addDays, formatTanggal } from "@/lib/time";
import { SessionRunner } from "./session-runner";

export const metadata: Metadata = { title: "Timer fokus · Studivo" };

export default function SesiPage() {
  return (
    <Suspense fallback={<SesiSkeleton />}>
      <SesiContent />
    </Suspense>
  );
}

async function SesiContent() {
  const today = await getToday();
  const checkin = await getCheckinOn(today);
  const plan = checkin ? await getLatestPlanFor(checkin.id) : null;
  const hasil = plan ? bacaHasil(plan.hasil) : null;
  const label = formatTanggal(today);

  if (!checkin || !plan || !hasil) {
    return (
      <>
        <PageHead label={label} title="Timer fokus" />
        <div className="card max-w-2xl p-6 sm:p-8">
          <CardTitle
            icon={<IconTimer />}
            tone="blue"
            title="Belum ada rencana tersimpan hari ini"
            sub="Timer memakai sesi dan jeda dari rencana yang kamu simpan."
          />
          <p className="mt-5 text-[15px] leading-relaxed text-ink-2">
            {checkin ? "Susun rencana malam ini, simpan, lalu buka halaman ini lagi." : "Isi check-in dulu, lalu susun dan simpan rencana malam ini."}
          </p>
          <Pill href={checkin ? "/rencana" : "/checkin"} size="lg" className="mt-6">
            {checkin ? "Susun rencana" : "Mulai check-in"}
          </Pill>
        </div>
      </>
    );
  }
  const langkah = susunLangkah(hasil.rencana, hasil.jamSekarang);

  if (langkah.length === 0) {
    return (
      <>
        <PageHead label={label} title="Timer fokus" />
        <div className="card max-w-2xl p-6 sm:p-8">
          <CardTitle icon={<IconList />} tone="amber" title="Rencana ini tidak punya sesi" sub="Semua tugas di rencana tersimpan ditunda." />
          <p className="mt-5 text-[15px] leading-relaxed text-ink-2">
            Susun ulang dengan jam berhenti yang lebih longgar, atau istirahat saja malam ini.
          </p>
          <Pill href="/rencana" variant="secondary" size="lg" className="mt-6">
            Kembali ke rencana
          </Pill>
        </div>
      </>
    );
  }
  return (
    <>
      <PageHead label={label} title="Timer fokus" />
      <SessionRunner
        planId={plan.id}
        langkah={langkah}
        jamSekarang={hasil.jamSekarang}
        jamBerhenti={plan.jamBerhenti}
        kondisi={{
          level: checkin.tingkatLelah,
          jamLayar: checkin.jamLayar,
          stres: checkin.stres,
          jamTidur: checkin.jamTidur,
          reaksiPct: slowdownPct(checkin.medianReaksiMs, checkin.baselineMs),
        }}
        riwayat={gabungRiwayat(await getRiwayatJeda(addDays(today, -13), plan.id))}
        feedback={
          plan.feedback
            ? { membantu: plan.feedback.membantu, catatan: plan.feedback.catatan, alasan: (plan.feedback.alasan as AlasanTidak | null) ?? null, sesiSelesai: plan.feedback.sesiSelesai }
            : null
        }
        rekapServer={
          plan.rekap
            ? {
                fokusMenit: plan.rekap.fokusMenit,
                sesiTuntas: plan.rekap.sesiTuntas,
                sesiTotal: plan.rekap.sesiTotal,
                jedaDiambil: plan.rekap.jedaDiambil,
                kaliDitahan: plan.rekap.kaliDitahan,
                kaliTinggalTab: plan.rekap.kaliTinggalTab,
                sesi: bacaSesi(plan.rekap.sesi) ?? undefined,
              }
            : null
        }
      />
    </>
  );
}

function SesiSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat timer fokus">
      <Skeleton className="mb-10 h-28 max-w-2xl" />
      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <Skeleton className="h-[480px]" />
        <Skeleton className="h-80" />
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHead, Skeleton } from "@/components/app/shell";
import { ReactionBars } from "@/components/app/reaction-bars";
import { IconAlert, IconBed, IconBrain, IconEye, IconZap } from "@/components/app/icons";
import { Alert, CardTitle, IconChip, LEVEL_TONE, Pill, SampleTag, TONE, type Tone } from "@/components/ui";
import { countCheckins, getBaselineInputs, getCheckinOn, getRecentCheckins, getRekapSince, getToday } from "@/lib/dal";
import { LEVEL_STYLE, REACTION, THRESHOLDS, baselineFrom, formatHours, slowdownPct, tandaLelah } from "@/lib/fatigue";
import { bacaPola, type Pola } from "@/lib/pola";
import { addDays, formatTanggal } from "@/lib/time";
import { CheckinFlow } from "./checkin-flow";

export const metadata: Metadata = { title: "Check-in · Studivo" };

export default function CheckinPage({ searchParams }: PageProps<"/checkin">) {
  return (
    <Suspense fallback={<CheckinSkeleton />}>
      <CheckinContent searchParams={searchParams} />
    </Suspense>
  );
}

async function CheckinContent({ searchParams }: { searchParams: PageProps<"/checkin">["searchParams"] }) {
  const sp = await searchParams;
  const today = await getToday();
  const [checkin, total] = await Promise.all([getCheckinOn(today), countCheckins()]);
  const ulang = sp.ulang === "1";

  if (checkin && !ulang) {
    const sejak = addDays(today, -6);
    const [rows, rekap, awal] = await Promise.all([getRecentCheckins(sejak), getRekapSince(sejak), getBaselineInputs("__none__")]);
    const pola = bacaPola(rows, baselineFrom(awal), rekap).find((p) => p.nada === "perhatian") ?? null;
    return <CheckinResult checkin={checkin} today={today} pola={pola} />;
  }

  const checkinKe = checkin ? total : total + 1;
  return (
    <>
      <PageHead label={formatTanggal(today)} title={checkin ? "Check-in ulang hari ini" : "Check-in malam ini"}>
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-ink-2">
          {checkin
            ? "Hasil baru akan menggantikan check-in hari ini."
            : checkinKe <= REACTION.baselineCheckins
              ? `Tiga pertanyaan, lalu tes reaksi sekitar satu menit. Ini check-in ke-${checkinKe}: setelah 3 kali, Studivo tahu kecepatan reaksi biasamu dan mulai membandingkannya.`
              : "Tiga pertanyaan, lalu tes reaksi sekitar satu menit."}
        </p>
      </PageHead>
      <CheckinFlow
        checkinKe={checkinKe}
        initial={checkin ? { jamTidur: checkin.jamTidur, stres: checkin.stres, jamLayar: checkin.jamLayar } : undefined}
      />
    </>
  );
}

type CheckinRow = NonNullable<Awaited<ReturnType<typeof getCheckinOn>>>;

function CheckinResult({ checkin: c, today, pola }: { checkin: CheckinRow; today: string; pola: Pola | null }) {
  const s = LEVEL_STYLE[c.tingkatLelah];
  const tone = LEVEL_TONE[c.tingkatLelah];
  const dilewati = c.medianReaksiMs === null;
  const pct = slowdownPct(c.medianReaksiMs, c.baselineMs);
  const rules: { nama: string; icon: React.ReactNode; tone: Tone; nilai: string; aturan: string; kena: boolean | null }[] = [
    {
      nama: "Tidur",
      icon: <IconBed />,
      tone: "violet",
      nilai: formatHours(c.jamTidur),
      aturan: `Tanda lelah kalau kurang dari ${THRESHOLDS.sleepHours} jam`,
      kena: c.jamTidur < THRESHOLDS.sleepHours,
    },
    {
      nama: "Stres",
      icon: <IconBrain />,
      tone: "orange",
      nilai: `${c.stres} dari 5`,
      aturan: `Tanda lelah kalau ${THRESHOLDS.stress} atau 5`,
      kena: c.stres >= THRESHOLDS.stress,
    },
    dilewati
      ? { nama: "Reaksi", icon: <IconZap />, tone: "blue", nilai: "Tes dilewati", aturan: "Tidak dihitung malam ini", kena: null }
      : pct === null
        ? {
            nama: "Reaksi",
            icon: <IconZap />,
            tone: "blue",
            nilai: `${c.medianReaksiMs} ms`,
            aturan: "Belum dibandingkan, reaksi biasamu belum terbentuk",
            kena: null,
          }
        : {
            nama: "Reaksi",
            icon: <IconZap />,
            tone: "blue",
            nilai: pct > 0 ? `${pct}% lebih lambat dari biasanya` : pct < 0 ? `${-pct}% lebih cepat dari biasanya` : "Sama dengan biasanya",
            aturan: `Tanda lelah kalau ${THRESHOLDS.reactionSlowdownPct}% atau lebih lambat`,
            kena: pct >= THRESHOLDS.reactionSlowdownPct,
          },
  ];
  const segmen: { level: "rendah" | "sedang" | "tinggi"; ket: string }[] = [
    { level: "rendah", ket: "tanpa tanda" },
    { level: "sedang", ket: "1 tanda" },
    { level: "tinggi", ket: "2 atau 3 tanda" },
  ];

  return (
    <>
      <PageHead label={formatTanggal(today)} title="Hasil check-in" />

      <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
        <section aria-labelledby="hasil-level" className="card p-6 sm:p-7">
          <div className="flex items-start justify-between gap-3">
            <CardTitle icon={<IconBrain />} tone={tone} title="Saran untuk malam ini" sub="Dari jam tidur, stres, dan tes reaksi" />
            {c.dataContoh && <SampleTag />}
          </div>

          <p id="hasil-level" className={`mt-6 text-4xl font-extrabold tracking-tight sm:text-5xl ${s.text}`}>
            {s.judul}
          </p>
          <p className="mt-1 text-[15px] font-semibold text-ink-2">{tandaLelah(c.poin).replace(/^t/, "T")}</p>

          <ol className="mt-5 grid grid-cols-3 gap-1.5" aria-label="Jenis rencana">
            {segmen.map((g) => {
              const aktif = g.level === c.tingkatLelah;
              return (
                <li key={g.level}>
                  <span aria-hidden className={`block h-2.5 rounded-full ${aktif ? TONE[LEVEL_TONE[g.level]].bar : "bg-mist"}`} />
                  <span className={`mt-1.5 block text-xs ${aktif ? "font-semibold text-ink" : "text-ink-2"}`}>
                    {LEVEL_STYLE[g.level].label}, {g.ket}
                    {aktif && <span className="sr-only"> (hasilmu)</span>}
                  </span>
                </li>
              );
            })}
          </ol>

          <p className="mt-6 text-[15px] leading-relaxed text-ink">{c.alasan}</p>

          <ul className="mt-5 space-y-2.5">
            {rules.map((r) => (
              <li key={r.nama} className="flex items-center gap-3 rounded-xl border border-line p-3">
                <IconChip tone={r.tone} size="sm">
                  {r.icon}
                </IconChip>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">
                    {r.nama} <span className="font-normal tabular-nums text-ink-2">· {r.nilai}</span>
                  </p>
                  <p className="text-xs text-ink-2">{r.aturan}</p>
                </div>
                <span
                  className={`shrink-0 rounded-lg px-2 py-1 text-xs font-bold ${
                    r.kena ? "bg-orange-50 text-orange-700" : "bg-mist text-ink-2"
                  }`}
                >
                  {r.kena === null ? "Tidak dihitung" : r.kena ? "Tanda lelah" : "Aman"}
                </span>
              </li>
            ))}
          </ul>

          {!dilewati && c.baselineMs === null && (
            <Alert tone="blue" className="mt-4">
              Reaksi biasamu dihitung dari 3 check-in pertama yang memakai tes. Sampai itu terkumpul, reaksi belum ikut
              dihitung.
            </Alert>
          )}
          {c.tingkatLelah === "tinggi" && (
            <Alert tone="amber" className="mt-4" title="Di halaman rencana:">
              mode <b>Cukup untuk malam ini</b> sudah dinyalakan, jadi hanya tugas yang tenggatnya dekat yang dijadwalkan. Kamu
              bisa mematikannya.
            </Alert>
          )}

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Pill href="/rencana" size="lg">
              Susun rencana malam ini
            </Pill>
            <Pill href="/checkin?ulang=1" variant="secondary" size="lg">
              Check-in ulang
            </Pill>
          </div>
        </section>

        <div className="flex flex-col gap-5">
          <section aria-labelledby="hasil-reaksi" className="card p-6 sm:p-7">
            {dilewati ? (
              <>
                <CardTitle id="hasil-reaksi" icon={<IconZap />} tone="blue" title="Tes reaksi dilewati" sub="Rencana malam ini memakai jam tidur dan stres saja" />
                <p className="mt-4 text-sm leading-relaxed text-ink-2">
                  Tes reaksi membantu melihat kalau kamu lebih lelah dari yang terasa. Kamu bisa mengulang check-in dengan tes kapan
                  saja malam ini.
                </p>
              </>
            ) : (
              <>
                <CardTitle
                  id="hasil-reaksi"
                  icon={<IconZap />}
                  tone="blue"
                  title="Tes reaksi"
                  sub={`Nilai tengah ${c.medianReaksiMs} ms · ${c.jumlahLambat} dari ${c.percobaanMs.length} lambat`}
                />
                <div className="mt-6">
                  <ReactionBars trials={c.percobaanMs} baselineMs={c.baselineMs} medianMs={c.medianReaksiMs as number} />
                </div>
              </>
            )}
          </section>

          <section aria-labelledby="hasil-layar" className="card p-6 sm:p-7">
            <CardTitle id="hasil-layar" icon={<IconEye />} tone="blue" title="Waktu layar hari ini" sub="Dicatat untuk dashboard, tidak mengubah rencana" />
            <p className="mt-4 text-3xl font-extrabold tabular-nums">{formatHours(c.jamLayar)}</p>
            <Link href="/tentang#aturan" className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-iris underline-offset-2 hover:underline">
              Cara Studivo menghitung hasil ini
            </Link>
          </section>

          {pola && (
            <section aria-labelledby="hasil-pola" className="card border-amber-200 p-6 sm:p-7">
              <CardTitle id="hasil-pola" icon={<IconAlert />} tone="amber" title={pola.judul} sub="Dari check-in 7 hari terakhir" />
              <p className="mt-3 text-sm leading-relaxed text-ink-2">{pola.isi}</p>
              <Link href="/dashboard" className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-iris underline-offset-2 hover:underline">
                Lihat semua pola di dashboard
              </Link>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
function CheckinSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat check-in">
      <Skeleton className="mb-10 h-28 max-w-2xl" />
      <Skeleton className="h-[420px]" />
    </div>
  );
}

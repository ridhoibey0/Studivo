import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { IconAlert, IconBrain, IconCheck, IconList, IconTrend } from "@/components/app/icons";
import { PageHead, Skeleton } from "@/components/app/shell";
import { Tabs } from "@/components/app/tabs";
import { CardTitle, LEVEL_TONE, LevelBadge, Pill, ProgressBar, SampleTag, TONE } from "@/components/ui";
import { getBaselineInputs, getFeedbackSince, getRecentCheckins, getRekapSince, getToday } from "@/lib/dal";
import { LEVEL_STYLE, THRESHOLDS, baselineFrom, slowdownPct, type FatigueLevel } from "@/lib/fatigue";
import { NAMA_KEGIATAN, gabungRiwayat, type Kegiatan } from "@/lib/plan/jeda";
import { bacaPola, type Pola } from "@/lib/pola";
import { bacaSesi } from "@/lib/pola-sesi";
import { HARI, addDays, formatTanggal, weekday } from "@/lib/time";
import { SesiCard } from "./sesi-card";
import { TrenChart, type DayPoint } from "./trend-charts";

export const metadata: Metadata = { title: "Riwayat · Studivo" };

export default function RiwayatPage() {
  return (
    <Suspense fallback={<RiwayatSkeleton />}>
      <RiwayatContent />
    </Suspense>
  );
}

const koma = (n: number) => String(n).replace(".", ",");
const hariPendek = (t: string) => `${HARI[weekday(t)].slice(0, 3)} ${Number(t.slice(8))}`;

async function RiwayatContent() {
  const today = await getToday();
  const sejak = addDays(today, -6);
  const [semua, umpan, rekap] = await Promise.all([
    getRecentCheckins(addDays(today, -59)),
    getFeedbackSince(sejak),
    getRekapSince(sejak),
  ]);
  const rows = semua.filter((r) => r.tanggal >= sejak);
  // Baseline: median 3 check-in pertama sepanjang masa.
  const baseline = baselineFrom(await getBaselineInputs("__none__"));
  const rentang = `${formatTanggal(sejak, false)} sampai ${formatTanggal(today, false)}`;
  const head = <PageHead label={`7 hari terakhir, ${rentang}`} title="Riwayat belajar" />;

  if (rows.length === 0) {
    return (
      <>
        {head}
        <section aria-labelledby="kosong-judul" className="card p-6 sm:p-7">
          <CardTitle id="kosong-judul" icon={<IconTrend />} tone="blue" title="Belum ada check-in minggu ini" sub="Riwayat terisi dari check-in dan timer" />
          <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-ink-2">
            Grafik tidur, stres, dan reaksi muncul di sini setelah check-in pertamamu. Pola mulai terbaca setelah 3 check-in.
          </p>
          <Pill href="/checkin" size="md" className="mt-5">
            Mulai check-in
          </Pill>
        </section>
      </>
    );
  }

  const byDate = new Map(rows.map((r) => [r.tanggal, r]));
  const days: DayPoint[] = Array.from({ length: 7 }, (_, i) => {
    const tanggal = addDays(sejak, i);
    const r = byDate.get(tanggal);
    return {
      tanggal,
      label: hariPendek(tanggal),
      tidur: r?.jamTidur ?? null,
      stres: r?.stres ?? null,
      reaksi: r?.medianReaksiMs ?? null,
      layar: r?.jamLayar ?? null,
    };
  });

  const n = rows.length;
  const adaContoh = rows.some((r) => r.dataContoh);

  const sebaran: Record<FatigueLevel, number> = { rendah: 0, sedang: 0, tinggi: 0 };
  rows.forEach((r) => sebaran[r.tingkatLelah]++);

  const faktor = [
    { label: `Tidur kurang dari ${THRESHOLDS.sleepHours} jam`, hari: rows.filter((r) => r.jamTidur < THRESHOLDS.sleepHours).length },
    { label: `Stres ${THRESHOLDS.stress} atau 5`, hari: rows.filter((r) => r.stres >= THRESHOLDS.stress).length },
    {
      label: `Reaksi ${THRESHOLDS.reactionSlowdownPct}% lebih lambat`,
      hari: rows.filter((r) => (slowdownPct(r.medianReaksiMs, baseline) ?? 0) >= THRESHOLDS.reactionSlowdownPct).length,
    },
  ].sort((a, b) => b.hari - a.hari);

  const rataTidur = Math.round((rows.reduce((a, r) => a + r.jamTidur, 0) / n) * 10) / 10;
  const sesiTotal = rekap.reduce((a, r) => a + r.sesiTotal, 0);
  const sesiTuntas = rekap.reduce((a, r) => a + r.sesiTuntas, 0);
  const angka = [
    { label: "Rata-rata tidur", nilai: `${koma(rataTidur)} jam`, sub: `dari ${n} check-in` },
    {
      label: "Sesi selesai",
      nilai: sesiTotal ? `${Math.round((sesiTuntas / sesiTotal) * 100)}%` : "Belum ada",
      sub: sesiTotal ? `${sesiTuntas} dari ${sesiTotal} sesi timer` : "Muncul setelah kamu memakai timer",
    },
    { label: "Hari check-in", nilai: `${n} dari 7`, sub: rentang },
  ];

  const ringkasan = (
    <div className="space-y-6">
      <dl className="grid gap-3 sm:grid-cols-3">
        {angka.map((a) => (
          <div key={a.label} className="card px-5 py-4">
            <dt className="text-sm text-ink-2">{a.label}</dt>
            <dd className="mt-1 text-[28px] font-extrabold leading-none tracking-tight tabular-nums">{a.nilai}</dd>
            <dd className="mt-1.5 text-xs text-ink-2">{a.sub}</dd>
          </div>
        ))}
      </dl>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.1fr_1fr]">
        <PolaCard pola={bacaPola(rows, baseline, rekap)} />

        <section aria-labelledby="minggu-judul" className="card p-6">
          <h2 id="minggu-judul" className="text-lg font-bold">
            Rencana yang disarankan per hari
          </h2>
          <ol className="mt-4 grid grid-cols-7 gap-1.5" aria-label="Rencana yang disarankan per hari">
            {days.map((d) => {
              const r = byDate.get(d.tanggal);
              const nama = r ? LEVEL_STYLE[r.tingkatLelah].label : "Tidak check-in";
              return (
                <li key={d.tanggal} className="text-center">
                  <span
                    aria-hidden
                    title={nama}
                    className={`block h-9 rounded-md ${r ? TONE[LEVEL_TONE[r.tingkatLelah]].bar : "border border-dashed border-line"}`}
                  />
                  <span className="mt-1 block text-[11px] text-ink-2">{d.label.split(" ")[0]}</span>
                  <span className="sr-only">{nama}</span>
                </li>
              );
            })}
          </ol>
          <dl className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            {(["rendah", "sedang", "tinggi"] as const).map((l) => (
              <div key={l} className="flex items-center gap-1.5">
                <span aria-hidden className={`size-2.5 rounded-sm ${TONE[LEVEL_TONE[l]].bar}`} />
                <dt className="text-ink-2">{LEVEL_STYLE[l].label}</dt>
                <dd className="font-bold tabular-nums">{sebaran[l]} hari</dd>
              </div>
            ))}
          </dl>

          <h3 className="mt-6 border-t border-line pt-5 text-[15px] font-bold">Yang paling sering jadi tanda lelah</h3>
          <ul className="mt-3 space-y-3">
            {faktor.map((f) => (
              <li key={f.label}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span>{f.label}</span>
                  <span className="font-bold tabular-nums">
                    {f.hari} dari {n} hari
                  </span>
                </div>
                <ProgressBar value={f.hari} max={n} tone="blue" label={`${f.label}: ${f.hari} dari ${n} hari`} className="mt-1.5 h-2" />
              </li>
            ))}
          </ul>
        </section>
      </div>

      <TimerCard umpan={umpan} rekap={rekap} />
    </div>
  );

  const grafik = (
    <div className="space-y-6">
      <TrenChart days={days} baseline={baseline} />
      <SesiCard
        contoh={rekap.some((r) => r.dataContoh && r.sesi !== null)}
        malam={rekap
          .map((r) => ({ tanggal: r.plan.checkin?.tanggal ?? "", sesi: bacaSesi(r.sesi) ?? [] }))
          .filter((m) => m.tanggal && m.sesi.length > 0)
          .sort((a, b) => a.tanggal.localeCompare(b.tanggal))}
      />
    </div>
  );

  const tabel = (
    <section aria-labelledby="tabel-judul" className="card p-6">
      <h2 id="tabel-judul" className="flex items-center gap-2 text-lg font-bold">
        <IconList className="size-5 text-ink-2" />
        Rincian per hari
      </h2>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-ink-2">
            <tr className="border-b border-line">
              <th scope="col" className="py-2 pr-2 font-medium">Hari</th>
              <th scope="col" className="py-2 pr-2 font-medium">Rencana</th>
              <th scope="col" className="py-2 pr-2 text-right font-medium">Tidur</th>
              <th scope="col" className="py-2 pr-2 text-right font-medium">Stres</th>
              <th scope="col" className="py-2 pr-2 text-right font-medium">Reaksi</th>
              <th scope="col" className="hidden py-2 text-right font-medium sm:table-cell">Layar</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {[...days].reverse().map((d) => {
              const r = byDate.get(d.tanggal);
              return (
                <tr key={d.tanggal}>
                  <th scope="row" className="whitespace-nowrap py-2.5 pr-2 font-medium">
                    {d.label}
                    {d.tanggal === today && <span className="ml-1 text-ink-2">(hari ini)</span>}
                  </th>
                  {r ? (
                    <>
                      <td className="py-2.5 pr-2">
                        <LevelBadge level={r.tingkatLelah} short />
                      </td>
                      <td className="whitespace-nowrap py-2.5 pr-2 text-right tabular-nums">{koma(r.jamTidur)} j</td>
                      <td className="py-2.5 pr-2 text-right tabular-nums">{r.stres}</td>
                      <td className={`py-2.5 pr-2 text-right tabular-nums ${r.medianReaksiMs === null ? "text-ink-2" : ""}`}>
                        {r.medianReaksiMs ?? "Dilewati"}
                      </td>
                      <td className="hidden py-2.5 text-right tabular-nums sm:table-cell">{koma(r.jamLayar)} j</td>
                    </>
                  ) : (
                    <td colSpan={5} className="py-2.5 text-ink-2">
                      Tidak check-in
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-sm text-ink-2">
        Semua data bisa diunduh atau dihapus di{" "}
        <Link href="/pengaturan" className="font-medium text-iris underline-offset-2 hover:underline">
          pengaturan
        </Link>
        .
      </p>
    </section>
  );

  return (
    <>
      {head}
      <Tabs
        label="Tampilan riwayat"
        extra={adaContoh ? <SampleTag className="mb-2" /> : undefined}
        tabs={[
          { key: "ringkasan", label: "Ringkasan", isi: ringkasan },
          { key: "grafik", label: "Grafik", isi: grafik },
          { key: "tabel", label: "Tabel", isi: tabel },
        ]}
      />
    </>
  );
}

function RiwayatSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat riwayat" className="space-y-5">
      <Skeleton className="h-16 max-w-md" />
      <Skeleton className="h-12" />
      <div className="grid gap-3 sm:grid-cols-3">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Skeleton className="h-80" />
        <Skeleton className="h-80" />
      </div>
    </div>
  );
}

type Umpan = Awaited<ReturnType<typeof getFeedbackSince>>;
type RekapRows = Awaited<ReturnType<typeof getRekapSince>>;

/** Hasil timer dan umpan balik 7 hari. Semua angka dari data nyata. */
function TimerCard({ umpan, rekap }: { umpan: Umpan; rekap: RekapRows }) {
  const contoh = umpan.some((u) => u.dataContoh) || rekap.some((r) => r.dataContoh);
  const tuntas = rekap.reduce((a, r) => a + r.sesiTuntas, 0);
  const total = rekap.reduce((a, r) => a + r.sesiTotal, 0);
  const jeda = rekap.reduce((a, r) => a + r.jedaDiambil, 0);
  const jedaMax = rekap.reduce((a, r) => a + Math.max(0, r.sesiTotal - 1), 0);
  const membantu = umpan.filter((u) => u.membantu).length;
  const catatan = umpan.find((u) => u.catatan)?.catatan;
  const ditambah = rekap.reduce((a, r) => a + (r.jedaDitambah ?? 0), 0);
  const kegiatan = Object.entries(gabungRiwayat(rekap.map((r) => r.kegiatanJeda)))
    .filter(([, v]) => v.disarankan > 0)
    .sort((a, b) => b[1].dilakukan / b[1].disarankan - a[1].dilakukan / a[1].disarankan)
    .slice(0, 3) as [Kegiatan, { disarankan: number; dilakukan: number; membantu?: number }][];

  const baris = [
    { label: "Sesi tuntas", v: tuntas, max: total },
    { label: "Jeda diambil", v: jeda, max: jedaMax },
    { label: "Rencana terasa membantu", v: membantu, max: umpan.length },
  ];

  return (
    <section aria-labelledby="timer-judul" className="card p-6">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="timer-judul" className="text-lg font-bold">
          Hasil timer dan jeda
        </h2>
        {contoh && <SampleTag />}
      </div>
      {rekap.length === 0 && umpan.length === 0 ? (
        <>
          <p className="mt-3 text-sm leading-relaxed text-ink-2">
            Jalankan rencana dengan timer. Sesi yang tuntas dan jeda yang diambil tercatat di sini.
          </p>
          <Pill href="/rencana/sesi" variant="secondary" className="mt-4">
            Buka timer
          </Pill>
        </>
      ) : (
        <div className="mt-5 grid gap-8 lg:grid-cols-2">
          <ul className="space-y-4">
            {baris.map((b) => (
              <li key={b.label}>
                <div className="flex justify-between text-sm">
                  <span>{b.label}</span>
                  <span className="font-bold tabular-nums">{b.max ? `${b.v} dari ${b.max}` : "–"}</span>
                </div>
                <ProgressBar value={b.v} max={b.max || 1} tone="blue" label={`${b.label} ${b.v} dari ${b.max}`} className="mt-1.5 h-2" />
              </li>
            ))}
          </ul>
          <div className="lg:border-l lg:border-line lg:pl-8">
            <p className="text-sm font-semibold">Kegiatan jeda yang kamu tandai</p>
            {kegiatan.length ? (
              <ul className="mt-2 divide-y divide-line">
                {kegiatan.map(([j, v]) => (
                  <li key={j} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span>{NAMA_KEGIATAN[j]}</span>
                    <span className="text-right tabular-nums text-ink-2">
                      <b className="font-bold text-ink">{v.dilakukan}</b> dari {v.disarankan} saran
                      {(v.membantu ?? 0) > 0 && <span className="block text-xs">{v.membantu} kali dinilai membantu</span>}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-ink-2">Belum ada kegiatan jeda yang ditandai.</p>
            )}
            {ditambah > 0 && <p className="mt-2 text-xs text-ink-2">Kamu menambah jeda total {ditambah} menit.</p>}
            {catatan && <p className="mt-3 line-clamp-2 text-xs text-ink-2">Catatan terakhir: &ldquo;{catatan}&rdquo;</p>}
          </div>
        </div>
      )}
    </section>
  );
}

const NADA: Record<Pola["nada"], { label: string; icon: ReactNode }> = {
  perhatian: { label: "Perlu diperhatikan", icon: <IconAlert className="size-4" /> },
  baik: { label: "Sudah baik", icon: <IconCheck className="size-4" /> },
  info: { label: "Catatan", icon: <IconList className="size-4" /> },
};

/** Satu-satunya blok gelap di dashboard, karena ini kesimpulan minggunya. */
function PolaCard({ pola }: { pola: Pola[] }) {
  return (
    <section aria-labelledby="pola-judul" className="card p-6">
      <h2 id="pola-judul" className="flex items-center gap-2 text-lg font-bold">
        <IconBrain className="size-5 text-iris" />
        Pola minggu ini
      </h2>
      <p className="mt-0.5 text-sm text-ink-2">Dibaca dari datamu dengan aturan tetap. Bukan diagnosis.</p>
      <ul className="mt-5 space-y-3">
        {pola.map((p) => (
          <li key={p.judul} className="rounded-xl bg-mist p-4">
            <p className={`flex items-center gap-1.5 text-xs font-semibold ${p.nada === "perhatian" ? "text-berat" : "text-ink-2"}`}>
              {NADA[p.nada].icon}
              {NADA[p.nada].label}
            </p>
            <p className="mt-1.5 text-[15px] font-semibold leading-snug">{p.judul}</p>
            <p className="mt-1 text-sm leading-relaxed text-ink">{p.isi}</p>
            <p className="mt-2 text-xs text-ink-2">Aturan: {p.aturan}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

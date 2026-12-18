import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { IconArrowRight, IconLampu, IconMoon, IconSun } from "@/components/app/icons";
import { Skeleton } from "@/components/app/shell";
import { SampleTag } from "@/components/ui";
import { getBaselineInputs, getCurrentUser, getNow, getRecentCheckins, getRekapSince, getTimeZone, getToday } from "@/lib/dal";
import { THRESHOLDS, baselineFrom } from "@/lib/fatigue";
import { bacaPola } from "@/lib/pola";
import { HARI, addDays, localTime, weekday } from "@/lib/time";
import { PersiapanMalam } from "./persiapan";

export const metadata: Metadata = { title: "Dashboard · Studivo" };

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}

/** Sapaan menurut jam di zona waktu pengguna. */
const sapaan = (jam: number) =>
  jam >= 18 || jam < 4 ? "Selamat malam" : jam < 11 ? "Selamat pagi" : jam < 15 ? "Selamat siang" : "Selamat sore";

async function DashboardContent() {
  const [today, user, tz, now] = await Promise.all([getToday(), getCurrentUser(), getTimeZone(), getNow()]);
  const jam = Number(localTime(tz, now).slice(0, 2));
  const malam = jam >= 18 || jam < 4;
  const Ikon = malam ? IconMoon : IconSun;

  return (
    <>
      <div className="mb-6 flex items-center gap-3.5">
        <Ikon className={`size-9 shrink-0 ${malam ? "text-night-2" : "text-amber-600"}`} />
        <div className="min-w-0">
          <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-ink text-balance sm:text-[30px]">
            {sapaan(jam)}, {user.nama.replace(/\s*\(demo\)$/i, "")}
          </h1>
          <p className="text-[15px] text-ink-2">
            {malam ? "Siap belajar malam ini?" : "Siapkan rencana untuk nanti malam."}
            {user.isDemo && " Tujuh hari sebelumnya berisi data contoh. Malam ini kamu isi sendiri."}
          </p>
        </div>
      </div>
      <PersiapanMalam samping={<PolaMini today={today} />} bawah={<InsightMingguan today={today} />} />
    </>
  );
}

const hariPendek = (t: string) => HARI[weekday(t)].slice(0, 3);
const koma = (n: number) => String(n).replace(".", ",");

/**
 * Kartu kecil jam tidur 7 hari. Satu seri saja, jadi tanpa legenda; garis putus-putus adalah batas 6 jam.
 * Rincian lengkap (grafik dengan tooltip, tabel) ada di halaman Riwayat.
 */
async function PolaMini({ today }: { today: string }) {
  const sejak = addDays(today, -6);
  const rows = await getRecentCheckins(sejak);
  const byDate = new Map(rows.map((r) => [r.tanggal, r]));
  const hari = Array.from({ length: 7 }, (_, i) => {
    const t = addDays(sejak, i);
    return { t, v: byDate.get(t)?.jamTidur ?? null };
  });
  const isi = hari.filter((h) => h.v !== null) as { t: string; v: number }[];
  const kurang = isi.filter((h) => h.v < THRESHOLDS.sleepHours).length;
  const rata = isi.length ? Math.round((isi.reduce((a, h) => a + h.v, 0) / isi.length) * 10) / 10 : null;

  // Kanvas SVG 280 x 96, sumbu y 3 sampai 10 jam supaya selisih antarmalam terlihat.
  const W = 280;
  const H = 96;
  const PAD = 8;
  const MIN = 3;
  const x = (i: number) => PAD + (i * (W - PAD * 2)) / 6;
  const y = (v: number) => H - PAD - ((Math.min(Math.max(v, MIN), 10) - MIN) / (10 - MIN)) * (H - PAD * 2);
  const titik = hari.map((h, i) => (h.v === null ? null : { x: x(i), y: y(h.v), t: h.t, v: h.v }));
  // Garis hanya menyambung hari yang berurutan; hari tanpa check-in memutus garis.
  const ruas: { garis: string; area: string }[] = [];
  let grup: { x: number; y: number }[] = [];
  const tutup = () => {
    if (grup.length) {
      const garis = grup.map((q, k) => `${k ? "L" : "M"}${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join("");
      const area = `${garis}L${grup[grup.length - 1].x.toFixed(1)} ${H - PAD}L${grup[0].x.toFixed(1)} ${H - PAD}Z`;
      ruas.push({ garis, area });
    }
    grup = [];
  };
  titik.forEach((p) => (p ? grup.push(p) : tutup()));
  tutup();

  return (
    <section aria-labelledby="pola-mini-judul" className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="pola-mini-judul" className="font-bold text-ink">
          Jam tidur 7 hari terakhir
        </h2>
        {rows.some((r) => r.dataContoh) && <SampleTag />}
      </div>
      {isi.length === 0 ? (
        <p className="mt-2 text-sm leading-relaxed text-ink-2">Belum ada check-in minggu ini. Grafik terisi setelah kamu check-in.</p>
      ) : (
        <>
          <p className="mt-1 text-sm text-ink-2">
            Jam tidur rata-rata <b className="font-bold tabular-nums text-ink">{koma(rata!)} jam</b>
            {kurang > 0 ? `, ${kurang} malam di bawah ${THRESHOLDS.sleepHours} jam` : `, tidak ada malam di bawah ${THRESHOLDS.sleepHours} jam`}
          </p>
          <svg viewBox={`0 0 ${W} ${H + 18}`} className="mt-3 w-full" role="img" aria-label={`Jam tidur per malam: ${hari.map((h) => `${hariPendek(h.t)} ${h.v === null ? "tidak check-in" : `${koma(h.v)} jam`}`).join(", ")}`}>
            <line x1={0} x2={W} y1={y(THRESHOLDS.sleepHours)} y2={y(THRESHOLDS.sleepHours)} stroke="#c2410c" strokeWidth="1" strokeDasharray="4 4" opacity=".7" />
            <text x={0} y={y(THRESHOLDS.sleepHours) + 14} fontSize="10" fill="#5c5a78">
              {THRESHOLDS.sleepHours} jam
            </text>
            {ruas.map((r) => (
              <path key={`a${r.garis}`} d={r.area} fill="#4f3fd8" opacity=".08" />
            ))}
            {ruas.map((r) => (
              <path key={r.garis} d={r.garis} fill="none" stroke="#4f3fd8" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
            ))}
            {titik.map(
              (p) =>
                p && (
                  <circle key={p.t} cx={p.x} cy={p.y} r="4" fill={p.v < THRESHOLDS.sleepHours ? "#c2410c" : "#4f3fd8"} stroke="#fff" strokeWidth="2">
                    <title>{`${hariPendek(p.t)}: ${koma(p.v)} jam`}</title>
                  </circle>
                ),
            )}
            {hari.map((h, i) => (
              <text key={h.t} x={x(i)} y={H + 14} textAnchor="middle" fontSize="10" fill="#5c5a78">
                {hariPendek(h.t)}
              </text>
            ))}
          </svg>
        </>
      )}
      <div className="mt-1 flex justify-end">
        <Link href="/riwayat" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-ink underline-offset-2 hover:underline">
          Lihat riwayat
          <IconArrowRight className="size-4" />
        </Link>
      </div>
    </section>
  );
}

/** Satu pola paling penting minggu ini, dari aturan tetap yang sama dengan halaman Riwayat. */
async function InsightMingguan({ today }: { today: string }) {
  const sejak = addDays(today, -6);
  const [rows, rekap, base] = await Promise.all([getRecentCheckins(sejak), getRekapSince(sejak), getBaselineInputs("__none__")]);
  const pola = bacaPola(rows, baselineFrom(base), rekap);
  const utama = pola.find((p) => p.nada === "perhatian") ?? pola[0];
  return (
    <section aria-labelledby="insight-judul" className="card flex items-start gap-4 p-5 sm:p-6">
      <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-lamp-soft text-amber-700">
        <IconLampu className="size-6" />
      </span>
      <div className="min-w-0 flex-1">
        <h2 id="insight-judul" className="font-bold text-ink">
          Pola minggu ini
        </h2>
        {utama ? (
          <>
            <p className="mt-1 text-[15px] font-semibold leading-snug text-ink">{utama.judul}</p>
            <p className="mt-0.5 text-sm leading-relaxed text-ink-2">{utama.isi}</p>
          </>
        ) : (
          <p className="mt-1 text-sm leading-relaxed text-ink-2">Pola mulai terbaca setelah 3 check-in.</p>
        )}
        <Link href="/riwayat" className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-iris underline-offset-2 hover:underline">
          Lihat semua pola
        </Link>
      </div>
    </section>
  );
}

function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat dashboard" className="space-y-6">
      <Skeleton className="h-14 max-w-md" />
      <div className="grid gap-5 lg:grid-cols-[1fr_22rem]">
        <Skeleton className="h-96" />
        <div className="space-y-5">
          <Skeleton className="h-56" />
          <Skeleton className="h-48" />
        </div>
      </div>
    </div>
  );
}

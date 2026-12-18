import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { IconCheck, IconJam } from "@/components/app/icons";
import { HitungMundur } from "@/components/app/nav-links";
import { Alert, LevelBadge, Pill, SampleTag } from "@/components/ui";
import { getCheckinOn, getCurrentUser, getLatestPlanFor, getTimeZone, getToday } from "@/lib/dal";
import { BREAK_MIN, jamBerhentiDari, LEVEL_STYLE, SESSION_LIMIT_MIN } from "@/lib/fatigue";
import { bacaHasil } from "@/lib/plan/hasil";
import { idTime, localTime } from "@/lib/time";

type Langkah = {
  judul: string;
  isi: ReactNode;
  selesai: boolean;
  /** Jam langkah ini selesai, di zona waktu pengguna. */
  jam?: string;
  aksi: { href: string; label: string };
  /** Tautan untuk langkah yang sudah selesai. */
  lihat?: { href: string; label: string };
};

const durasi = (menit: number) => {
  const j = Math.floor(menit / 60);
  const m = menit % 60;
  return j && m ? `${j} jam ${m} menit` : j ? `${j} jam` : `${m} menit`;
};
const jamKoma = (menit: number) => `${String(menit / 60).replace(".", ",")} jam`;

/**
 * Bagian atas dashboard: checklist malam ini (kiri) dan jam berhenti (kanan, di atas `samping`).
 * Langkah yang sedang berjalan disorot dan punya satu tombol; langkah lain cukup satu baris.
 */
export async function PersiapanMalam({ samping, bawah }: { samping?: ReactNode; bawah?: ReactNode }) {
  const [today, user, tz] = await Promise.all([getToday(), getCurrentUser(), getTimeZone()]);
  const checkin = await getCheckinOn(today);
  const plan = checkin ? await getLatestPlanFor(checkin.id) : null;
  const hasil = plan ? bacaHasil(plan.hasil) : null;
  const jamDari = (d?: Date | null) => (d ? idTime(localTime(tz, d)) : undefined);

  const sesi = hasil?.rencana.sesi ?? [];
  const menitSesi = sesi.reduce((n, s) => n + s.durasi_menit, 0);
  const ditunda = hasil?.rencana.ditunda.length ?? 0;

  const langkah: Langkah[] = [
    {
      judul: "Check-in malam ini",
      selesai: !!checkin,
      jam: jamDari(checkin?.createdAt),
      isi: checkin ? LEVEL_STYLE[checkin.tingkatLelah].judul : "Jam tidur, stres, dan tes reaksi singkat. Sekitar dua menit.",
      aksi: { href: "/checkin", label: "Mulai check-in" },
      lihat: { href: "/checkin", label: "Lihat hasil" },
    },
    {
      judul: "Susun rencana belajar",
      selesai: !!plan,
      jam: jamDari(plan?.createdAt),
      isi: plan
        ? `Rencana malam ini sudah disusun${plan.sumber === "ai" ? " dengan penjelasan AI." : " dengan aturan tetap."}`
        : "Tulis tugas malam ini. Studivo membaginya jadi sesi pendek yang selesai sebelum jam berhenti.",
      aksi: { href: "/rencana", label: "Susun rencana" },
      lihat: { href: "/rencana", label: "Lihat rencana" },
    },
    {
      judul: "Jalankan timer fokus",
      selesai: !!plan?.rekap || !!plan?.feedback,
      jam: jamDari(plan?.rekap?.createdAt),
      isi: plan?.rekap
        ? `${plan.rekap.sesiTuntas} dari ${plan.rekap.sesiTotal} sesi selesai, fokus ${durasi(plan.rekap.fokusMenit)}`
        : "Timer memandu sesi dan jeda satu per satu.",
      aksi: { href: "/rencana/sesi", label: "Buka timer" },
      lihat: { href: "/rencana/sesi", label: "Lihat rekap" },
    },
    {
      judul: "Nilai rencana malam ini",
      selesai: !!plan?.feedback,
      jam: jamDari(plan?.feedback?.createdAt),
      isi: plan?.feedback
        ? plan.feedback.membantu
          ? "Rencana malam ini kamu nilai membantu"
          : "Rencana malam ini kamu nilai belum membantu"
        : "Nilai apakah rencananya membantu. Jawabanmu dipakai untuk rencana besok.",
      aksi: { href: "/rencana/sesi#umpan-balik", label: "Isi umpan balik" },
    },
  ];
  const aktif = langkah.findIndex((l) => !l.selesai);
  const selesai = langkah.filter((l) => l.selesai).length;

  const jam = plan?.jamBerhenti ?? (user.jamBangun ? jamBerhentiDari(user.jamBangun, user.targetTidurMenit) : null);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <section
        aria-labelledby="persiapan-judul"
        className="order-1 min-w-0 card p-5 sm:p-6 lg:col-start-1 lg:row-start-1"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id="persiapan-judul" className="text-lg font-bold tracking-tight">
            {aktif === -1 ? "Malam ini sudah selesai" : "Persiapan malam ini"}
          </h2>
          <p className="text-sm text-ink-2">
            <b className="font-bold text-ink tabular-nums">{selesai}</b> dari {langkah.length} selesai
          </p>
        </div>
        <div
          className="mt-3 h-2 overflow-hidden rounded-full bg-mist"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={langkah.length}
          aria-valuenow={selesai}
          aria-label="Langkah malam ini yang sudah selesai"
        >
          <div className="h-full rounded-full bg-iris transition-[width]" style={{ width: `${(selesai / langkah.length) * 100}%` }} />
        </div>

        <section aria-labelledby="porsi-judul" className="mt-4 rounded-xl bg-bg p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="porsi-judul" className="text-[15px] font-bold text-ink">
              Porsi belajar malam ini
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              {checkin && <LevelBadge level={checkin.tingkatLelah} />}
              {(checkin?.dataContoh || plan?.dataContoh) && <SampleTag />}
            </div>
          </div>
          {checkin ? (
            <>
              <p className="mt-2 text-sm leading-relaxed text-ink-2">{checkin.alasan}</p>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
                <PorsiMetric label="Maks. durasi sesi" value={`${SESSION_LIMIT_MIN[checkin.tingkatLelah]} menit`} />
                <PorsiMetric label="Jeda antar sesi" value={`${BREAK_MIN[checkin.tingkatLelah]} menit`} />
                <PorsiMetric label="Jam berhenti" value={jam ? idTime(jam) : "Belum diatur"} />
              </dl>
              {plan && hasil ? (
                <>
                  <p className="mt-3 text-sm font-semibold text-ink">
                    {sesi.length} sesi, total {durasi(menitSesi)} fokus.
                    {ditunda === 0
                      ? " Semua tugas yang dipilih muat sebelum jam berhenti."
                      : ` ${ditunda} tugas belum muat malam ini.`}
                  </p>
                  {ditunda > 0 && (
                    <details className="mt-1">
                      <summary className="min-h-11 py-3 text-sm font-semibold text-iris underline-offset-2 hover:underline active:decoration-2">
                        Lihat alasan {ditunda} tugas yang ditunda
                      </summary>
                      <ul className="space-y-2 pb-2 text-sm leading-relaxed text-ink-2">
                        {hasil.rencana.ditunda.map((t, i) => (
                          <li key={`${t.tugas}-${i}`}>
                            <span className="font-semibold text-ink">{t.tugas}:</span> {t.alasan}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </>
              ) : plan ? (
                <Alert tone="red" role="status" className="mt-3">
                  Ringkasan rencana tidak dapat dibaca.{" "}
                  <Link href="/rencana" className="font-semibold underline underline-offset-2">
                    Buka rencana
                  </Link>{" "}
                  untuk memeriksanya.
                </Alert>
              ) : (
                <p className="mt-3 text-sm leading-relaxed text-ink-2">
                  Tulis tugas malam ini untuk melihat mana yang muat sebelum jam berhenti.
                </p>
              )}
            </>
          ) : (
            <p className="mt-2 text-sm leading-relaxed text-ink-2">
              Check-in menentukan panjang sesi dan jeda. Setelah kamu menulis tugas, Studivo menyusun yang muat sebelum jam berhenti.
            </p>
          )}
        </section>

        <ol className="mt-4">
          {langkah.map((l, i) => {
            const now = i === aktif;
            return (
              <li
                key={l.judul}
                aria-current={now ? "step" : undefined}
                className={`flex gap-3.5 rounded-xl border-l-4 px-3 py-3.5 ${now ? "border-iris bg-sky/60" : "border-transparent"}`}
              >
                <span
                  aria-hidden
                  className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full ${
                    l.selesai ? "bg-iris text-white" : now ? "border-2 border-iris bg-white" : "border-2 border-line bg-white"
                  }`}
                >
                  {l.selesai ? <IconCheck className="size-3.5" /> : now ? <span className="size-2 rounded-full bg-iris" /> : null}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <h3 className="text-[15px] font-semibold text-ink">
                      {l.judul}
                      {l.selesai && l.jam && <span className="ml-1.5 font-normal tabular-nums text-ink-2">{l.jam}</span>}
                      {now && <span className="ml-1.5 text-sm font-semibold text-iris">Sekarang</span>}
                      <span className="sr-only">{l.selesai ? ", selesai" : now ? "" : ", belum"}</span>
                    </h3>
                    {(l.selesai || now) && <p className="mt-0.5 text-sm leading-relaxed text-ink-2">{l.isi}</p>}
                  </div>
                  {now ? (
                    <Pill href={l.aksi.href} size="md" className="shrink-0 self-start sm:self-center">
                      {l.aksi.label}
                    </Pill>
                  ) : l.selesai && l.lihat ? (
                    <Link
                      href={l.lihat.href}
                      className="inline-flex min-h-11 shrink-0 items-center self-start text-sm font-semibold text-iris underline-offset-2 hover:underline sm:self-center"
                    >
                      {l.lihat.label}
                    </Link>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
        {aktif === -1 && (
          <div className="mt-3 flex items-center gap-4 rounded-xl bg-bg p-3">
            <Image src="/stiker/tidur.webp" alt="" width={560} height={380} className="h-auto w-28 shrink-0 sm:w-36" />
            <p className="text-[15px] leading-relaxed text-ink">Semua langkah selesai. Waktunya simpan ponsel dan bersiap tidur.</p>
          </div>
        )}
      </section>

      <div className="order-2 grid gap-5 sm:grid-cols-2 lg:col-start-2 lg:row-start-1 lg:grid-cols-1">
        <section aria-labelledby="berhenti-judul" className="card p-5 sm:p-6">
          <h2 id="berhenti-judul" className="text-sm font-semibold text-ink-2">
            Jam berhenti belajar
          </h2>
          {jam ? (
            <>
              <div className="mt-1 flex items-center justify-between gap-3">
                <p className="text-5xl font-extrabold tabular-nums tracking-tight text-ink">{idTime(jam)}</p>
                <IconJam className="size-10 text-iris" />
              </div>
              <HitungMundur jam={jam} className="mt-1.5" />
              <p className="mt-3 text-sm leading-relaxed text-ink-2">
                {plan
                  ? "Dari rencana yang kamu simpan malam ini."
                  : `Dari jam bangun ${idTime(user.jamBangun!)}, target tidur ${jamKoma(user.targetTidurMenit)}, ditambah 30 menit bersiap tidur.`}
              </p>
            </>
          ) : (
            <p className="mt-2 text-[15px] leading-relaxed text-ink-2">
              Isi jam bangunmu, lalu Studivo menghitung jam berhenti belajar dari target tidurmu.
            </p>
          )}
          <Pill href="/pengaturan#tidur" variant="soft" size="md" className="mt-4 w-full">
            {user.jamBangun ? "Ubah jam bangun" : "Atur jam bangun"}
          </Pill>
        </section>
        {samping}
      </div>

      <div className="order-3 min-w-0 lg:col-span-2 lg:row-start-2">{bawah}</div>
    </div>
  );
}

function PorsiMetric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium text-ink-2">{label}</dt>
      <dd className="mt-0.5 font-bold tabular-nums text-ink">{value}</dd>
    </div>
  );
}

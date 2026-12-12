import Link from "next/link";
import type { ReactNode } from "react";
import { IconCheck } from "@/components/app/icons";
import { SisaWaktu } from "@/components/app/nav-links";
import { Pill } from "@/components/ui";
import { getCheckinOn, getCurrentUser, getLatestPlanFor, getToday } from "@/lib/dal";
import { jamBerhentiDari, LEVEL_STYLE, tandaLelah } from "@/lib/fatigue";
import { bacaHasil } from "@/lib/plan/hasil";
import { idTime } from "@/lib/time";

type Langkah = {
  judul: string;
  isi: ReactNode;
  selesai: boolean;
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
 * Bagian atas dashboard: langkah malam ini (kiri) dan jam berhenti (kanan).
 * Langkah yang sedang berjalan disorot dan punya satu tombol utama; sisanya cukup tautan teks.
 */
export async function PersiapanMalam() {
  const [today, user] = await Promise.all([getToday(), getCurrentUser()]);
  const checkin = await getCheckinOn(today);
  const plan = checkin ? await getLatestPlanFor(checkin.id) : null;
  const hasil = plan ? bacaHasil(plan.hasil) : null;

  const sesi = hasil?.rencana.sesi ?? [];
  const menitSesi = sesi.reduce((n, s) => n + s.durasi_menit, 0);
  const ditunda = hasil?.rencana.ditunda.length ?? 0;

  const langkah: Langkah[] = [
    {
      judul: "Check-in kondisi",
      selesai: !!checkin,
      isi: checkin ? (
        <>
          <b className={`font-semibold ${LEVEL_STYLE[checkin.tingkatLelah].text}`}>{LEVEL_STYLE[checkin.tingkatLelah].judul}</b>,{" "}
          {tandaLelah(checkin.poin)}.
        </>
      ) : (
        "Jam tidur, stres, dan tes reaksi singkat. Sekitar dua menit."
      ),
      aksi: { href: "/checkin", label: "Mulai check-in" },
      lihat: { href: "/checkin", label: "Lihat hasil" },
    },
    {
      judul: "Susun rencana belajar",
      selesai: !!plan,
      isi: plan
        ? `${sesi.length} sesi, total ${durasi(menitSesi)}${ditunda > 0 ? `, ${ditunda} tugas ditunda` : ""}.`
        : "Tulis tugas malam ini. Studivo membaginya jadi sesi pendek yang selesai sebelum jam berhenti.",
      aksi: { href: "/rencana", label: "Susun rencana" },
      lihat: { href: "/rencana", label: "Lihat rencana" },
    },
    {
      judul: "Jalankan timer fokus",
      selesai: !!plan?.rekap || !!plan?.feedback,
      isi: plan?.rekap
        ? `${plan.rekap.sesiTuntas} dari ${plan.rekap.sesiTotal} sesi selesai, fokus ${durasi(plan.rekap.fokusMenit)}.`
        : "Timer memandu sesi dan jeda satu per satu.",
      aksi: { href: "/rencana/sesi", label: "Buka timer" },
      lihat: { href: "/rencana/sesi", label: "Lihat rekap" },
    },
    {
      judul: "Tutup malam",
      selesai: !!plan?.feedback,
      isi: plan?.feedback
        ? plan.feedback.membantu
          ? "Kamu menilai rencana malam ini membantu."
          : "Kamu menilai rencana malam ini belum membantu."
        : "Nilai apakah rencana malam ini membantu. Jawabanmu masuk ke pola di bawah.",
      aksi: { href: "/rencana/sesi#umpan-balik", label: "Isi umpan balik" },
    },
  ];
  const aktif = langkah.findIndex((l) => !l.selesai);
  const selesai = langkah.filter((l) => l.selesai).length;

  const jam = plan?.jamBerhenti ?? (user.jamBangun ? jamBerhentiDari(user.jamBangun, user.targetTidurMenit) : null);

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_20rem] xl:items-start">
      <section aria-labelledby="persiapan-judul" className="card p-5 sm:p-7">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id="persiapan-judul" className="text-xl font-bold tracking-tight">
            {aktif === -1 ? "Malam ini sudah selesai" : "Persiapan malam ini"}
          </h2>
          <p className="text-sm font-semibold text-iris">
            {selesai} dari {langkah.length} selesai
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

        <ol className="mt-5 space-y-2.5">
          {langkah.map((l, i) => {
            const now = i === aktif;
            return (
              <li
                key={l.judul}
                aria-current={now ? "step" : undefined}
                className={`flex gap-4 rounded-xl border p-4 sm:p-5 ${now ? "border-iris/30 bg-sky/40" : "border-line bg-white"}`}
              >
                <span
                  aria-hidden
                  className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold ${
                    l.selesai ? "bg-rendah text-white" : now ? "bg-iris text-white" : "bg-mist text-ink-2"
                  }`}
                >
                  {l.selesai ? <IconCheck /> : i + 1}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <h3 className={`font-semibold ${l.selesai ? "text-ink-2" : "text-ink"}`}>
                      {l.judul}
                      <span className="sr-only">{l.selesai ? ", selesai" : now ? ", langkah sekarang" : ", belum"}</span>
                    </h3>
                    <p className="mt-0.5 text-sm leading-relaxed text-ink-2">{l.isi}</p>
                    {now && (
                      <Pill href={l.aksi.href} size="md" className="mt-3">
                        {l.aksi.label}
                      </Pill>
                    )}
                  </div>
                  {!now && (
                    <Link
                      href={l.selesai && l.lihat ? l.lihat.href : l.aksi.href}
                      className="inline-flex min-h-11 shrink-0 items-center self-start text-sm font-semibold text-iris underline-offset-2 hover:underline sm:self-center"
                    >
                      {l.selesai && l.lihat ? l.lihat.label : l.aksi.label}
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
        {aktif === -1 && (
          <p className="mt-4 text-[15px] leading-relaxed text-ink-2">Semua langkah selesai. Simpan ponselmu dan tidur sesuai rencana.</p>
        )}
      </section>

      <section aria-labelledby="berhenti-judul" className="rounded-2xl bg-iris p-6 text-white">
        <h2 id="berhenti-judul" className="text-sm font-semibold text-white/90">
          Jam berhenti belajar
        </h2>
        {jam ? (
          <>
            <p className="mt-1 text-5xl font-extrabold tabular-nums tracking-tight">{idTime(jam)}</p>
            <SisaWaktu jam={jam} className="mt-1 text-white/90" />
            <p className="mt-4 border-t border-white/20 pt-4 text-sm leading-relaxed text-white/90">
              {plan
                ? "Dari rencana yang kamu simpan malam ini."
                : `Dihitung dari jam bangun ${idTime(user.jamBangun!)}, tidur ${jamKoma(user.targetTidurMenit)}, dan 30 menit bersiap tidur.`}
            </p>
          </>
        ) : (
          <p className="mt-2 text-[15px] leading-relaxed text-white/90">
            Atur jam bangunmu. Studivo menghitung kapan kamu harus berhenti belajar supaya tidurmu cukup.
          </p>
        )}
        <Link
          href="/pengaturan#tidur"
          className="mt-5 flex h-11 items-center justify-center rounded-xl bg-white text-sm font-bold text-iris transition-colors hover:bg-sky"
        >
          {user.jamBangun ? "Ubah jam bangun" : "Atur jam bangun"}
        </Link>
      </section>
    </div>
  );
}

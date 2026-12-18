import type { ReactNode } from "react";
import { IconAlert, IconCheck, IconList, IconTimer } from "@/components/app/icons";
import { Pill, SampleTag } from "@/components/ui";
import { MIN_SESI, bacaPolaSesi, jumlahSesiDimulai, type MalamSesi } from "@/lib/pola-sesi";
import type { Pola } from "@/lib/pola";
import type { StatusSesi } from "@/lib/plan/timer";
import { HARI, weekday } from "@/lib/time";

const WARNA: Record<StatusSesi, string> = {
  selesai: "bg-green-600",
  dihentikan: "bg-amber-400",
  dilewati: "bg-slate-300",
  ditunda: "bg-slate-300",
  belum: "bg-slate-200",
};

const LABEL: Record<StatusSesi, string> = {
  selesai: "tuntas",
  dihentikan: "berhenti di tengah",
  dilewati: "dilewati",
  ditunda: "ditunda",
  belum: "belum dimulai",
};

const NADA: Record<Pola["nada"], { label: string; icon: ReactNode }> = {
  perhatian: { label: "Perlu diperhatikan", icon: <IconAlert className="size-4" /> },
  baik: { label: "Sudah baik", icon: <IconCheck className="size-4" /> },
  info: { label: "Catatan", icon: <IconList className="size-4" /> },
};

/**
 * Sesi 7 hari: satu baris per malam, satu potong per sesi (lebar = panjang sesi), warnanya status.
 * Di sampingnya pengamatan dari data per sesi. Semua angka dari timer, tanpa skor gabungan.
 */
export function SesiCard({ malam, contoh }: { malam: MalamSesi[]; contoh: boolean }) {
  const ada = malam.filter((m) => m.sesi.length > 0);
  const terpanjang = Math.max(1, ...ada.map((m) => m.sesi.reduce((a, s) => a + (s.menitDisesuaikan ?? s.menitRencana), 0)));
  const dimulai = jumlahSesiDimulai(ada);
  const pola = bacaPolaSesi(ada);
  const fokus = ada.reduce((a, m) => a + m.sesi.reduce((b, s) => b + s.menitFokus, 0), 0);
  const rencana = ada.reduce(
    (a, m) => a + m.sesi.filter((s) => s.status !== "ditunda").reduce((b, s) => b + (s.menitDisesuaikan ?? s.menitRencana), 0),
    0,
  );

  return (
    <section aria-labelledby="sesi-judul" className="card p-6">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="sesi-judul" className="flex items-center gap-2 text-lg font-bold">
          <IconTimer className="size-5 text-iris" />
          Tiap sesi, 7 hari terakhir
        </h2>
        {contoh && <SampleTag />}
      </div>

      {ada.length === 0 ? (
        <>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-2">
            Saat kamu memakai timer, Studivo mencatat tiap sesi: jam mulai, menit fokus, dan apakah tuntas. Dari situ
            terlihat jam mulai yang paling sering tuntas dan perkiraan durasi yang perlu diubah.
          </p>
          <Pill href="/rencana/sesi" variant="secondary" className="mt-4">
            Buka timer
          </Pill>
        </>
      ) : (
        <div className="mt-5 grid gap-8 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="text-sm text-ink-2">
              Fokus <b className="font-bold tabular-nums text-ink">{fokus}</b> dari {rencana} menit yang direncanakan
            </p>
            <ol className="mt-4 space-y-3">
              {ada.map((m) => {
                const tuntas = m.sesi.filter((s) => s.status === "selesai").length;
                const total = m.sesi.reduce((a, s) => a + (s.menitDisesuaikan ?? s.menitRencana), 0);
                return (
                  <li key={m.tanggal} className="grid grid-cols-[3.25rem_1fr_auto] items-center gap-3">
                    <span className="text-xs font-medium text-ink-2">
                      {HARI[weekday(m.tanggal)].slice(0, 3)} {Number(m.tanggal.slice(8))}
                    </span>
                    <div aria-hidden className="flex h-6 gap-0.5" style={{ width: `${Math.max(12, (total / terpanjang) * 100)}%` }}>
                      {m.sesi.map((s) => (
                        <span
                          key={s.no}
                          title={`${s.tugas}: ${LABEL[s.status]}, ${s.menitFokus} dari ${s.menitDisesuaikan ?? s.menitRencana} menit`}
                          className={`h-full rounded ${WARNA[s.status]}`}
                          style={{ flexGrow: s.menitDisesuaikan ?? s.menitRencana, flexBasis: 0 }}
                        />
                      ))}
                    </div>
                    <span className="text-xs tabular-nums text-ink-2">
                      <b className="font-bold text-ink">{tuntas}</b>/{m.sesi.length} tuntas
                    </span>
                    <ul className="sr-only">
                      {m.sesi.map((s) => (
                        <li key={s.no}>
                          {s.tugas}: {LABEL[s.status]}, fokus {s.menitFokus} dari {s.menitDisesuaikan ?? s.menitRencana} menit
                          {s.mulaiAktual ? `, mulai ${s.mulaiAktual.replace(":", ".")}` : ""}
                        </li>
                      ))}
                    </ul>
                  </li>
                );
              })}
            </ol>
            <ul aria-label="Keterangan warna" className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2">
              {(
                [
                  ["bg-green-600", "Tuntas"],
                  ["bg-amber-400", "Berhenti di tengah"],
                  ["bg-slate-300", "Dilewati atau ditunda"],
                ] as const
              ).map(([w, l]) => (
                <li key={l} className="flex items-center gap-1.5">
                  <span aria-hidden className={`size-2.5 rounded-sm ${w}`} />
                  {l}
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:border-l lg:border-line lg:pl-8">
            <h3 className="text-[15px] font-bold">Yang terlihat dari sesimu</h3>
            {pola.length > 0 ? (
              <ul className="mt-3 space-y-3">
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
            ) : (
              <p className="mt-2 text-sm leading-relaxed text-ink-2">
                {dimulai < MIN_SESI
                  ? `Pengamatan muncul setelah ${MIN_SESI} sesi dimulai dengan timer. Sekarang baru ${dimulai}.`
                  : "Belum ada pola yang cukup jelas dari sesi minggu ini."}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

import { IconCoffee } from "@/components/app/icons";
import { BREAK_MIN, THRESHOLDS } from "@/lib/fatigue";
import { LAYAR_BANYAK_JAM } from "@/lib/plan/jeda";
import { SectionHead, WRAP } from "./section-head";

// Aturan isi jeda, sama dengan rekomendasiJeda() dan saranTambahJeda() di lib/plan/jeda.ts.
const ATURAN_JEDA = [
  { kalau: `Reaksi ${THRESHOLDS.reactionSlowdownPct}% lebih lambat dari biasanya`, maka: "Istirahat mata dulu" },
  { kalau: `Waktu layar ${LAYAR_BANYAK_JAM} jam atau lebih`, maka: "Istirahat mata dulu" },
  { kalau: `Stres ${THRESHOLDS.stress} atau 5`, maka: "Latihan napas" },
  { kalau: "Jeda kedua dan seterusnya", maka: "Peregangan" },
  { kalau: "Pindah tab atau menahan timer 2 kali", maka: "Tawaran tambah 5 menit" },
];

const LAIN = [
  {
    judul: "Jam berhenti dari jam bangun",
    isi: "Isi jam bangun besok, Studivo menyarankan jam berhenti supaya kamu tetap tidur 7 jam.",
  },
  {
    judul: "Riwayat 7 hari",
    isi: "Grafik tidur, stres, reaksi, dan waktu layar, plus pola yang terbaca dari minggu ini.",
  },
  {
    judul: "Unduh atau hapus datamu",
    isi: "Unduh semua datamu sebagai CSV, atau hapus akun beserta datanya, dari Pengaturan.",
  },
];



export function Features() {
  return (
    <section id="fitur" aria-labelledby="fitur-judul" className="scroll-mt-20 border-y border-line bg-white py-20 md:py-24">
      <div className={WRAP}>
        <SectionHead id="fitur-judul" title="Selain rencana: jeda, jam bangun, dan riwayatmu" />

        {/* Fitur utama bagian ini belum dijelaskan di bagian lain, jadi dapat tempat lebar penuh. */}
        <div className="mt-10 grid gap-8 rounded-2xl bg-bg p-6 sm:p-8 lg:grid-cols-[1fr_1.2fr] lg:gap-12">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-iris">
              <IconCoffee className="size-4" />
              Timer sesi dan jeda
            </p>
            <h3 className="mt-2 text-2xl font-extrabold tracking-tight">Jeda yang ikut hasil check-in</h3>
            <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
              Panjang jeda {BREAK_MIN.rendah}, {BREAK_MIN.sedang}, atau {BREAK_MIN.tinggi} menit sesuai jenis rencana.
              Isinya dipilih dari check-in malam itu, dengan aturan di tabel ini.
            </p>
          </div>
          <div className="overflow-hidden rounded-xl border border-line bg-white">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Aturan isi jeda</caption>
              <thead>
                <tr className="border-b border-line text-ink-2">
                  <th scope="col" className="px-4 py-3 font-medium">
                    Kalau
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Jeda berisi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {ATURAN_JEDA.map((a) => (
                  <tr key={a.kalau}>
                    <td className="px-4 py-3 text-ink">{a.kalau}</td>
                    <td className="px-4 py-3 font-semibold text-ink">{a.maka}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Fitur pendukung: daftar biasa tanpa kartu dan ikon. */}
        <dl className="mt-10 grid gap-x-10 gap-y-6 md:grid-cols-3">
          {LAIN.map((f) => (
            <div key={f.judul} className="border-t-2 border-ink pt-4">
              <dt className="text-lg font-bold">{f.judul}</dt>
              <dd className="mt-1.5 text-[15px] leading-relaxed text-ink-2">{f.isi}</dd>
            </div>
          ))}
        </dl>

      </div>
    </section>
  );
}

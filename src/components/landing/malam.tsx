import { WRAP } from "./section-head";

// Jam contoh, disamakan dengan rencana di hero (sesi pertama 19.30, berhenti 22.00).
const LANGKAH = [
  { jam: "19.15", judul: "Check-in", isi: "Isi jam tidur, stres, dan waktu layar, lalu tes reaksi 8 ketukan. Sekitar 1 menit." },
  { jam: "19.20", judul: "Tulis tugasmu", isi: "Studivo menghitung sesi dan jeda sampai jam berhenti, lalu AI menjelaskan urutannya." },
  { jam: "19.30", judul: "Sesi pertama", isi: "Timer berjalan. Saat jeda, Studivo menyarankan kegiatan tanpa layar." },
  { jam: "22.00", judul: "Jam berhenti", isi: "Nilai rencana malam ini, lalu tidur. Hasilnya tercatat di Riwayat.", berhenti: true },
];

export function Malam() {
  return (
    <section id="cara-kerja" aria-labelledby="malam-judul" className="scroll-mt-20 py-20 md:py-24">
      <div className={`${WRAP} grid gap-12 lg:grid-cols-[1fr_1.1fr] lg:gap-16`}>
        <div className="max-w-xl">
          <h2 id="malam-judul" className="text-3xl font-extrabold tracking-tight text-ink text-balance sm:text-4xl">
            Belajar malam sering molor lewat tengah malam
          </h2>
          <p className="mt-5 text-[17px] leading-relaxed text-ink-2">
            Tanpa jam berhenti, satu laporan bisa molor sampai jam 2 pagi, padahal semalam kamu cuma tidur 4 jam.
            Dengan Studivo, satu malam berjalan seperti ini.
          </p>
        </div>

        <div>
          <ol className="relative">
            {LANGKAH.map((l, i) => (
              <li key={l.jam} className="relative grid grid-cols-[4.5rem_1fr] gap-4 pb-8 last:pb-0 sm:grid-cols-[5.5rem_1fr]">
                {i < LANGKAH.length - 1 && (
                  <span aria-hidden className="absolute bottom-0 left-[5.5rem] top-3 w-px bg-line sm:left-[6.5rem]" />
                )}
                <span
                  className={`pt-0.5 text-right text-2xl font-extrabold tabular-nums tracking-tight sm:text-3xl ${
                    l.berhenti ? "text-amber-700" : "text-ink"
                  }`}
                >
                  {l.jam}
                </span>
                <div className="relative pl-6">
                  <span
                    aria-hidden
                    className={`absolute left-[-5px] top-3 size-2.5 rounded-full ${l.berhenti ? "bg-lamp" : "bg-iris"}`}
                  />
                  <h3 className="text-lg font-bold text-ink">{l.judul}</h3>
                  <p className="mt-1 text-[15px] leading-relaxed text-ink-2">{l.isi}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-6 text-sm text-ink-2">Jam di atas hanya contoh. Jam berhenti kamu tentukan sendiri.</p>
        </div>
      </div>
    </section>
  );
}

import Image from "next/image";
import Link from "next/link";
import { WRAP } from "./section-head";

// Empat alasan dari showcase. Judul di kiri, daftar di kanan: tiap butir berupa kalimat utuh
// tentang apa yang benar-benar dikerjakan aplikasi, bukan potongan slogan dalam kotak seragam.
// Ikon dari sticker pack pemilik produk, diletakkan di ubin putih supaya ukurannya seimbang.
const FITUR = [
  {
    judul: "Rencana ikut hasil check-in",
    isi: "Tidur kurang, stres tinggi, atau reaksi melambat membuat sesi malam itu lebih pendek dan jedanya lebih sering.",
    src: "/stiker/ikon-kalender.webp",
    w: 109,
    h: 120,
  },
  {
    judul: "Timer fokus dengan jeda",
    isi: "Timer berjalan per sesi, lalu menyarankan kegiatan jeda sebelum sesi berikutnya dimulai.",
    src: "/stiker/ikon-jam.webp",
    w: 102,
    h: 104,
  },
  {
    judul: "Jadwal yang konsisten, dijelaskan AI",
    isi: "Studivo menghitung jadwal dengan aturan tetap, jadi tugas yang sama selalu menghasilkan jadwal yang sama. AI menulis alasan tiap sesinya.",
    src: "/stiker/ikon-daftar.webp",
    w: 107,
    h: 135,
  },
  {
    judul: "Riwayat 7 hari",
    isi: "Grafik jam tidur, stres, dan reaksi seminggu terakhir, plus sesi timer yang selesai.",
    src: "/stiker/ikon-grafik.webp",
    w: 90,
    h: 78,
  },
];

export function FiturUtama() {
  return (
    <section id="fitur-utama" aria-labelledby="fitur-utama-judul" className="scroll-mt-20 bg-white pb-16 md:pb-20">
      <div className={WRAP}>
        <div className="grid gap-8 rounded-3xl bg-bg px-5 py-8 sm:px-8 sm:py-10 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-12">
          <div>
            <h2 id="fitur-utama-judul" className="text-2xl font-extrabold tracking-tight text-ink sm:text-[1.75rem]">
              Kenapa Studivo?
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
              Studivo menyusun rencana dari check-in malam ini, lalu memotongnya di jam berhenti yang kamu pilih.
            </p>
            <Link
              href="#cara-kerja"
              className="mt-4 inline-flex min-h-11 items-center text-[15px] font-semibold text-iris underline-offset-4 hover:underline"
            >
              Lihat alur satu malam
            </Link>
          </div>
          <ul className="grid gap-x-8 gap-y-7 sm:grid-cols-2">
            {FITUR.map((f) => (
              <li key={f.judul} className="flex items-start gap-4">
                <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-white">
                  <Image src={f.src} alt="" width={f.w} height={f.h} className="h-10 w-auto" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-ink">{f.judul}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink-2">{f.isi}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

import { SectionHead, WRAP } from "./section-head";

const BARIS = [
  { judul: "Yang disimpan", isi: "Akunmu (password dalam bentuk hash), isian check-in, tugas, rencana, dan rekap timer." },
  { judul: "Yang dikirim ke AI", isi: "Jenis rencana, jam, dan jadwal yang sudah dihitung. Kalau kamu memakai asisten chat, pesanmu dan daftar tugas aktif juga dikirim. Nama dan email tidak ikut." },
  { judul: "Yang tidak dilakukan", isi: "Studivo tidak memakai kamera atau smartwatch, dan tidak memberi diagnosis medis." },
];

export function Privacy() {
  return (
    <section id="privasi" aria-labelledby="privasi-judul" className="scroll-mt-20 py-20 md:py-24">
      <div className={WRAP}>
        <SectionHead id="privasi-judul" title="Data yang disimpan dan dikirim">
          Semua data bisa kamu hapus sendiri dari halaman pengaturan.
        </SectionHead>
        <dl className="mt-8 divide-y divide-line border-y border-line">
          {BARIS.map((b) => (
            <div key={b.judul} className="grid gap-1 py-5 md:grid-cols-[14rem_1fr] md:gap-10">
              <dt className="font-bold text-ink">{b.judul}</dt>
              <dd className="text-[15px] leading-relaxed text-ink-2">{b.isi}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

import { SectionHead } from "./section-head";

const QA = [
  {
    q: "Apakah Studivo bisa mendiagnosis kelelahan?",
    a: "Tidak. Tanda lelah hanya dipakai untuk memilih jenis rencana belajar, dan ambangnya belum diuji secara medis.",
  },
  {
    q: "Kenapa ada tes reaksi?",
    a: "Jam tidur dan stres kamu isi sendiri, jadi bisa meleset. Tes reaksi menambah satu ukuran yang dibandingkan dengan hasilmu sendiri. Tesnya boleh dilewati.",
  },
  {
    q: "Bagaimana kalau AI gagal atau alasannya aneh?",
    a: "Jadwalnya tidak bergantung pada AI. Studivo menghitungnya dengan aturan tetap, dan AI hanya menulis alasannya. Kalau AI gagal atau menyebut angka yang tidak ada di jadwal, alasan itu diganti kalimat dari aturan. Rencana juga bisa kamu ubah sebelum disimpan.",
  },
  {
    q: "Bisa dipakai di ponsel?",
    a: "Bisa, dan bisa dipasang di layar utama lewat menu browser.",
  },
];

export function Faq() {
  return (
    <section id="tanya" aria-labelledby="tanya-judul" className="scroll-mt-20 border-t border-line bg-white py-20 md:py-24">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <SectionHead id="tanya-judul" title="Tanya jawab" center />
        <div className="mt-10 space-y-3">
          {QA.map((x) => (
            <details key={x.q} className="group rounded-2xl border border-line bg-white open:bg-bg">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-[16px] font-semibold [&::-webkit-details-marker]:hidden">
                {x.q}
                <svg
                  aria-hidden
                  viewBox="0 0 24 24"
                  className="size-5 shrink-0 text-ink-2 transition-transform group-open:rotate-180"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </summary>
              <p className="px-5 pb-5 text-[15px] leading-relaxed text-ink-2">{x.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

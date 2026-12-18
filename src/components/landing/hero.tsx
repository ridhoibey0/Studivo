import Image from "next/image";
import { IconArrowRight, IconPlay } from "@/components/app/icons";
import { Pill } from "@/components/ui";
import { WRAP } from "./section-head";

// Susunan dan kata-kata mengikuti showcase pemilik produk (reference/Studivo Study Planner Dashboard Showcase.png).
// Ilustrasi dari sticker pack pemilik produk (reference/Study Planner Sticker Pack.png).
export function Hero() {
  return (
    <section aria-labelledby="hero-judul" className="overflow-hidden bg-white">
      <div className={`${WRAP} grid items-center gap-10 pb-10 pt-12 md:pt-16 lg:grid-cols-[1fr_1.1fr] lg:gap-10 lg:pb-14`}>
        <div className="min-w-0">
          <h1
            id="hero-judul"
            className="max-w-xl text-4xl font-extrabold leading-[1.1] tracking-tight text-ink text-balance sm:text-5xl lg:text-[3.3rem]"
          >
            Belajar lebih terarah, tidur tepat waktu.
          </h1>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-ink-2">
            Studivo menyusun rencana belajar malammu dari jam tidur, stres, dan tes reaksi, bukan cuma dari tenggat tugas.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            {/* Satu-satunya panah di halaman: tombol utama, menandai langkah berikutnya. */}
            <Pill href="/masuk?daftar=1" size="lg">
              Buat akun
              <IconArrowRight className="size-5" />
            </Pill>
            <Pill href="/masuk?demo=1" variant="secondary" size="lg" className="pl-3">
              <span aria-hidden className="grid size-7 place-items-center rounded-full bg-sky text-iris">
                <IconPlay className="size-3" />
              </span>
              Coba akun demo
            </Pill>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[600px]">
          <Image
            src="/stiker/meja-malam.webp"
            alt="Ilustrasi: pelajar berhoodie oranye belajar di depan laptop pada malam hari, dengan lampu meja dan jendela berbulan."
            width={737}
            height={468}
            loading="eager"
            fetchPriority="high"
            sizes="(min-width: 1024px) 600px, 100vw"
            className="h-auto w-full"
          />
          <Image
            src="/stiker/ikon-jam.webp"
            alt=""
            width={102}
            height={104}
            className="absolute -top-4 right-2 h-auto w-16 sm:w-20"
          />
        </div>
      </div>
    </section>
  );
}

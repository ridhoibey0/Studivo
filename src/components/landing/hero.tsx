import { IconCheck } from "@/components/app/icons";
import { Pill } from "@/components/ui";
import { Preview } from "./preview";
import { WRAP } from "./section-head";

export function Hero() {
  return (
    <section aria-labelledby="hero-judul" className="border-b border-line bg-white">
      <div className={`${WRAP} grid items-center gap-12 py-14 md:py-20 lg:grid-cols-[1fr_1.05fr] lg:gap-14`}>
        <div className="min-w-0">
          <h1
            id="hero-judul"
            className="text-4xl font-extrabold leading-[1.1] tracking-tight text-ink text-balance sm:text-5xl lg:text-[3.4rem]"
          >
            Jadwal belajar malam yang memendek saat kamu kurang tidur
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-2">
            Untuk pelajar dan mahasiswa. Tulis tugasmu, Studivo menyusun sesi, jeda, dan jam berhenti dari kondisimu
            malam itu.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Pill href="/masuk?daftar=1" size="lg">
              Buat akun
            </Pill>
            <Pill href="/masuk?demo=1" variant="secondary" size="lg">
              Coba akun demo
            </Pill>
          </div>
          <ul className="mt-6 flex flex-col gap-2 text-sm text-ink-2 sm:flex-row sm:flex-wrap sm:gap-x-5">
            {["Cukup ponsel atau laptop", "Tanpa kamera atau jam pintar"].map((t) => (
              <li key={t} className="flex items-center gap-1.5">
                <IconCheck className="size-4 text-iris" />
                {t}
              </li>
            ))}
          </ul>
        </div>

        <Preview />
      </div>
    </section>
  );
}

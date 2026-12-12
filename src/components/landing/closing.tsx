import Link from "next/link";
import { Logo, Pill } from "@/components/ui";
import { WRAP } from "./section-head";

export function ClosingCta() {
  return (
    <section aria-labelledby="penutup-judul" className="py-20 md:py-24">
      <div className={WRAP}>
        <div className="rounded-3xl bg-ink px-6 py-12 text-center text-white sm:px-12 md:py-16">
          <h2 id="penutup-judul" className="mx-auto max-w-2xl text-3xl font-extrabold tracking-tight text-balance sm:text-4xl">
            Susun rencana untuk malam ini
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
            Buat akun, isi check-in, lalu tulis tugasmu. Mau lihat dulu? Akun demo sudah berisi 7 hari data contoh.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Pill href="/masuk?daftar=1" variant="light" size="lg">
              Buat akun
            </Pill>
            <Pill href="/masuk?demo=1" variant="ghostDark" size="lg">
              Coba akun demo
            </Pill>
          </div>
        </div>
      </div>
    </section>
  );
}

const LINKS = [
  { href: "/tentang", label: "Tentang hasil ini" },
  { href: "/tentang#privasi", label: "Privasi" },
  { href: "/masuk", label: "Masuk" },
  { href: "/masuk?daftar=1", label: "Buat akun" },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-white">
      <div className={`${WRAP} flex flex-col gap-8 py-10 md:flex-row md:items-start md:justify-between`}>
        <div className="max-w-sm">
          <Logo tagline />
          <p className="mt-4 text-sm leading-relaxed text-ink-2">
            Alat bantu kebiasaan belajar untuk pelajar dan mahasiswa. Bukan alat diagnosis medis.
          </p>
        </div>
        <nav aria-label="Tautan kaki">
          <ul className="grid grid-cols-2 gap-x-10 text-sm font-medium text-ink-2">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="inline-flex min-h-11 items-center hover:text-iris">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}

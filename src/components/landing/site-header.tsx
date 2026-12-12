import Link from "next/link";
import { Logo, Pill } from "@/components/ui";

// Urutan sama dengan urutan bagian di halaman.
const NAV = [
  { href: "/#cara-kerja", label: "Cara kerja" },
  { href: "/#contoh", label: "Contoh rencana" },
  { href: "/#aturan", label: "Aturan lelah" },
  { href: "/#fitur", label: "Fitur" },
  { href: "/#tanya", label: "Tanya jawab" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" aria-label="Studivo, beranda" className="inline-flex min-h-11 shrink-0 items-center">
          <Logo />
        </Link>
        <nav aria-label="Bagian halaman" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {NAV.map((n) => (
              <li key={n.href}>
                <Link
                  href={n.href}
                  className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-ink-2 transition-colors hover:bg-mist hover:text-ink"
                >
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-2">
          <span className="hidden sm:contents">
            <Pill href="/masuk" variant="secondary">
              Masuk
            </Pill>
          </span>
          <Pill href="/masuk?daftar=1">
            Buat akun
          </Pill>
        </div>
      </div>
    </header>
  );
}

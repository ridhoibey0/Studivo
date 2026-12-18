"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

/** Menu untuk layar sempit. Tutup dengan Escape, klik tautan, atau tombol yang sama; fokus kembali ke tombol. */
export function MenuPonsel({ items }: { items: { href: string; label: string }[] }) {
  const [buka, setBuka] = useState(false);
  const id = useId();
  const tombol = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!buka) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setBuka(false);
        tombol.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [buka]);

  return (
    <div className="lg:hidden">
      <button
        ref={tombol}
        type="button"
        aria-expanded={buka}
        aria-controls={id}
        onClick={() => setBuka((b) => !b)}
        className="grid size-11 place-items-center rounded-xl border border-line text-ink transition-colors hover:bg-mist"
      >
        <svg viewBox="0 0 24 24" aria-hidden className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          {buka ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
        <span className="sr-only">{buka ? "Tutup menu" : "Buka menu"}</span>
      </button>
      <nav
        id={id}
        aria-label="Menu utama"
        hidden={!buka}
        className="absolute inset-x-0 top-16 border-b border-line bg-white px-4 pb-4 pt-2 shadow-sm"
      >
        <ul>
          {items.map((n) => (
            <li key={n.href}>
              <Link
                href={n.href}
                onClick={() => setBuka(false)}
                className="flex min-h-12 items-center rounded-lg px-3 text-base font-medium text-ink hover:bg-mist"
              >
                {n.label}
              </Link>
            </li>
          ))}
          <li>
            <Link href="/masuk?daftar=1" onClick={() => setBuka(false)} className="flex min-h-12 items-center rounded-lg px-3 text-base font-semibold text-iris hover:bg-mist">
              Buat akun
            </Link>
          </li>
        </ul>
      </nav>
    </div>
  );
}

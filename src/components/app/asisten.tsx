"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { kirimPesan } from "@/app/(app)/asisten/actions";
import { tambahTugasDariChat } from "@/app/(app)/kalender/actions";
import type { Cepat, Halaman, Usulan } from "@/lib/chat/asisten";
import { formatTanggal, idTime } from "@/lib/time";
import { Spinner } from "./field";
import { IconChat, IconCheck, IconFlag, IconKirim, IconPercakapanBaru, IconPlus, IconTutup } from "./icons";

// Asisten chat yang mengambang di pojok kanan bawah semua halaman aplikasi.
// Tombol cepat dijawab dari data tanpa AI; pesan bebas dijawab AI. Percakapan hanya ada di memori
// halaman ini dan hilang saat dimuat ulang.

type Item = {
  id: number;
  peran: "kamu" | "asisten";
  teks: string;
  usulan?: Usulan[];
  buka?: Halaman | null;
  sumber?: "ai" | "aturan";
};
type Kirim = { teks: string; cepat?: Cepat };

const CEPAT: { label: string; cepat?: Cepat; isi?: string }[] = [
  { label: "Tenggat minggu ini", cepat: "tenggat" },
  { label: "Rencana malam ini", cepat: "malam" },
  { label: "Catat tugas baru", isi: "Catat tugas: " },
  { label: "Susun rencana belajar", cepat: "susun" },
];

const TUJUAN: Record<Halaman, { href: string; label: string }> = {
  rencana: { href: "/rencana", label: "Buka Rencana belajar" },
  kalender: { href: "/kalender", label: "Buka Kalender" },
  checkin: { href: "/checkin", label: "Mulai check-in" },
};

function sapaan() {
  const jam = new Date().getHours();
  if (jam >= 4 && jam < 15) return "Ada tugas apa hari ini?";
  if (jam >= 15 && jam < 18) return "Siap belajar nanti malam?";
  return "Malam ini mau mengerjakan apa?";
}

let nomor = 0;

export function Asisten() {
  const path = usePathname();
  const [buka, setBuka] = useState(false);
  const [items, setItems] = useState<Item[]>([]);
  const [teks, setTeks] = useState("");
  const [galat, setGalat] = useState<{ pesan: string; ulang: Kirim } | null>(null);
  const [pending, start] = useTransition();
  const [salam, setSalam] = useState("Malam ini mau mengerjakan apa?");
  const tombolRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const daftarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (buka) inputRef.current?.focus();
  }, [buka]);

  useEffect(() => {
    daftarRef.current?.scrollTo({ top: daftarRef.current.scrollHeight, behavior: "smooth" });
  }, [items, pending, galat]);

  // Timer fokus sengaja bebas gangguan.
  if (path.startsWith("/rencana/sesi")) return null;

  // Di ponsel tombol bulat disembunyikan selama panel terbuka, jadi fokus dikembalikan setelah render.
  const tutup = () => {
    setBuka(false);
    requestAnimationFrame(() => tombolRef.current?.focus());
  };

  const kirim = (k: Kirim) => {
    if (pending) return;
    const riwayat = items.map(({ peran, teks }) => ({ peran, teks }));
    setGalat(null);
    setItems((xs) => [...xs, { id: ++nomor, peran: "kamu", teks: k.teks }]);
    start(async () => {
      try {
        const res = await kirimPesan(k.cepat ? { cepat: k.cepat, riwayat } : { pesan: k.teks, riwayat });
        if (!res.ok) {
          setGalat({ pesan: res.error, ulang: k });
          return;
        }
        setItems((xs) => [...xs, { id: ++nomor, peran: "asisten", teks: res.jawaban.balasan, usulan: res.jawaban.usulan, buka: res.jawaban.buka, sumber: res.sumber }]);
      } catch {
        setGalat({ pesan: "Pesan belum terkirim.", ulang: k });
      }
    });
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const t = teks.trim();
    if (!t) return;
    setTeks("");
    kirim({ teks: t });
  };

  const ulangLagi = () => {
    if (!galat) return;
    // Pesan yang gagal sudah tampil; kirim ulang tanpa menggandakannya.
    setItems((xs) => xs.slice(0, -1));
    kirim(galat.ulang);
  };

  return (
    <>
      {buka && (
        <section
          role="dialog"
          aria-modal="false"
          aria-labelledby="asisten-judul"
          onKeyDown={(e) => e.key === "Escape" && tutup()}
          className="fixed inset-x-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] top-20 z-50 flex flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-[0_18px_50px_-12px_rgb(37_32_107/0.35)] sm:inset-x-auto sm:bottom-[calc(9rem+env(safe-area-inset-bottom))] sm:right-6 sm:top-auto sm:h-[min(640px,calc(100dvh-14rem))] sm:w-[390px] lg:bottom-24 lg:h-[min(640px,calc(100dvh-8rem))]"
        >
          <header className="flex items-center gap-2 border-b border-line px-3 py-2">
            <button
              type="button"
              onClick={() => {
                setItems([]);
                setGalat(null);
                inputRef.current?.focus();
              }}
              disabled={items.length === 0 || pending}
              title="Percakapan baru"
              className="grid size-11 place-items-center rounded-xl text-ink-2 transition-colors hover:bg-mist hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
            >
              <IconPercakapanBaru />
              <span className="sr-only">Percakapan baru</span>
            </button>
            <h2 id="asisten-judul" className="flex-1 text-center text-[15px] font-bold text-ink">
              Asisten Studivo
            </h2>
            <button
              type="button"
              onClick={tutup}
              title="Tutup"
              className="grid size-11 place-items-center rounded-xl text-ink-2 transition-colors hover:bg-mist hover:text-ink"
            >
              <IconTutup />
              <span className="sr-only">Tutup asisten</span>
            </button>
          </header>

          <div ref={daftarRef} className="flex-1 overflow-y-auto px-4 py-4" aria-live="polite" aria-busy={pending}>
            {items.length === 0 ? (
              <div className="flex min-h-full flex-col justify-center py-2 text-center">
                <span aria-hidden className="mx-auto grid size-14 place-items-center rounded-2xl bg-night text-amber-300">
                  <IconChat className="size-7" />
                </span>
                <p className="mt-4 text-[22px] font-extrabold leading-tight tracking-tight text-ink text-balance">{salam}</p>
                <p className="mx-auto mt-2 max-w-72 text-sm leading-relaxed text-ink-2">
                  Tanya tenggat dan rencanamu, atau ceritakan tugas baru untuk dicatat ke Kalender.
                </p>
                <ul className="mt-5 grid gap-2">
                  {CEPAT.map((c) => (
                    <li key={c.label}>
                      <button
                        type="button"
                        onClick={() => {
                          if (c.isi) {
                            setTeks(c.isi);
                            inputRef.current?.focus();
                          } else kirim({ teks: c.label, cepat: c.cepat });
                        }}
                        className="min-h-11 w-full rounded-xl border border-iris/25 bg-white px-4 py-2.5 text-sm font-semibold text-iris transition-colors hover:border-iris/50 hover:bg-sky active:bg-sky/70"
                      >
                        {c.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <ol className="space-y-3">
                {items.map((m) => (
                  <li key={m.id} className={m.peran === "kamu" ? "flex justify-end" : ""}>
                    {m.peran === "kamu" ? (
                      <p className="max-w-[85%] whitespace-pre-line break-words rounded-2xl rounded-br-md bg-iris px-3.5 py-2 text-sm leading-relaxed text-white">
                        <span className="sr-only">Kamu: </span>
                        {m.teks}
                      </p>
                    ) : (
                      <BalasanAsisten m={m} onNavigasi={() => setBuka(false)} />
                    )}
                  </li>
                ))}
                {pending && (
                  <li className="flex items-center gap-2 text-sm text-ink-2">
                    <Spinner />
                    Menyiapkan jawaban…
                  </li>
                )}
              </ol>
            )}
            {galat && (
              <div role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                {galat.pesan}{" "}
                <button type="button" onClick={ulangLagi} className="min-h-11 font-semibold underline underline-offset-2">
                  Coba lagi
                </button>
              </div>
            )}
          </div>

          <form onSubmit={onSubmit} className="border-t border-line p-3">
            <div className="flex items-end gap-2">
              <label htmlFor="asisten-pesan" className="sr-only">
                Pesan untuk asisten
              </label>
              <textarea
                id="asisten-pesan"
                ref={inputRef}
                value={teks}
                onChange={(e) => setTeks(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }
                }}
                rows={1}
                maxLength={500}
                placeholder="Tanya soal tugas atau jadwalmu"
                className="max-h-32 min-h-11 flex-1 resize-none rounded-xl border border-line bg-bg px-3.5 py-2.5 text-[15px] text-ink placeholder:text-ink-2/80 focus:border-iris focus:bg-white focus:outline-none focus:ring-2 focus:ring-iris/20"
              />
              <button
                type="submit"
                disabled={pending || !teks.trim()}
                title="Kirim"
                className="grid size-11 shrink-0 place-items-center rounded-xl bg-iris text-white transition-colors hover:bg-iris-2 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <IconKirim />
                <span className="sr-only">Kirim</span>
              </button>
            </div>
            <p className="mt-2 text-[12px] leading-snug text-ink-2">
              AI hanya menerima daftar tugas dan jadwal malam ini, tanpa nama atau email. Percakapan tidak disimpan.
            </p>
          </form>
        </section>
      )}

      <button
        ref={tombolRef}
        type="button"
        onClick={() => {
          if (buka) return tutup();
          // Salam mengikuti jam di perangkat, dihitung saat dibuka (bukan saat render server).
          setSalam(sapaan());
          setBuka(true);
        }}
        aria-expanded={buka}
        title={buka ? "Tutup asisten" : "Buka asisten"}
        className={`fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 z-50 size-14 place-items-center rounded-full bg-iris text-white shadow-[0_10px_30px_-8px_rgb(79_63_216/0.7)] transition-colors hover:bg-iris-2 active:scale-95 lg:bottom-6 lg:right-6 ${
          buka ? "hidden sm:grid" : "grid"
        }`}
      >
        {buka ? <IconTutup className="size-6" /> : <IconChat className="size-6" />}
        <span className="sr-only">{buka ? "Tutup asisten" : "Buka asisten Studivo"}</span>
      </button>
    </>
  );
}

function BalasanAsisten({ m, onNavigasi }: { m: Item; onNavigasi: () => void }) {
  return (
    <div className="max-w-[92%]">
      <div className="whitespace-pre-line break-words rounded-2xl rounded-bl-md bg-mist px-3.5 py-2 text-sm leading-relaxed text-ink">
        <span className="sr-only">Asisten: </span>
        {m.teks}
      </div>
      {m.usulan && m.usulan.length > 0 && (
        <ul className="mt-2 space-y-2" aria-label="Usulan tugas">
          {m.usulan.map((u, i) => (
            <KartuUsulan key={i} u={u} />
          ))}
        </ul>
      )}
      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-ink-2">
        {m.buka && (
          <Link href={TUJUAN[m.buka].href} onClick={onNavigasi} className="inline-flex min-h-11 items-center font-semibold text-iris underline-offset-2 hover:underline">
            {TUJUAN[m.buka].label}
          </Link>
        )}
        <span>{m.sumber === "ai" ? "Dijawab AI" : "Dari data Studivo"}</span>
      </div>
    </div>
  );
}

function KartuUsulan({ u }: { u: Usulan }) {
  const [status, setStatus] = useState<"diam" | "ok" | string>("diam");
  const [pending, start] = useTransition();
  const tenggat = u.tanggal ? `Tenggat ${formatTanggal(u.tanggal)} ${idTime(u.jam ?? "23:59")}` : "Tanpa tenggat";
  const lama = u.estimasiMenit < 60 ? `${u.estimasiMenit} menit` : u.estimasiMenit % 60 ? `${Math.floor(u.estimasiMenit / 60)} jam ${u.estimasiMenit % 60} menit` : `${u.estimasiMenit / 60} jam`;
  return (
    <li className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5">
      <p className="flex items-start gap-1.5 text-sm font-semibold text-ink">
        <IconFlag className="mt-0.5 size-3.5 shrink-0 text-amber-700" />
        <span className="min-w-0 break-words">{u.judul}</span>
      </p>
      <p className="mt-0.5 pl-5 text-[13px] text-ink-2">
        {tenggat}, sekitar {lama}
      </p>
      <div className="mt-2 pl-5">
        {status === "ok" ? (
          <p className="flex min-h-9 items-center gap-1.5 text-[13px] font-semibold text-green-700">
            <IconCheck className="size-4" />
            Ditambahkan ke Kalender
          </p>
        ) : (
          <>
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  try {
                    const r = await tambahTugasDariChat(u);
                    setStatus(r?.ok ? "ok" : (r?.error ?? "Tugas belum bisa ditambahkan."));
                  } catch {
                    setStatus("Tugas belum bisa ditambahkan. Coba lagi.");
                  }
                })
              }
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-iris px-3 text-[13px] font-semibold text-white transition-colors hover:bg-iris-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pending ? <Spinner /> : <IconPlus />}
              Tambahkan
            </button>
            {status !== "diam" && (
              <p role="alert" className="mt-1.5 text-[13px] text-red-700">
                {status}
              </p>
            )}
          </>
        )}
      </div>
    </li>
  );
}

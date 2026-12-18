"use client";

import { useState } from "react";
import { IconCheck, IconFlag, IconMoon } from "@/components/app/icons";
import type { HariKalender, SesiKalender } from "@/lib/plan/tersimpan";
import { HARI, fromMin, idTime, toMin } from "@/lib/time";

// Kisi jam mingguan. Hanya jam malam yang ditampilkan (Studivo merencanakan belajar malam),
// dari sekitar 18.00 sampai lewat jam berhenti. Jam sebelum 12.00 dianggap sudah lewat tengah malam,
// jadi sesi 00.35 tetap berada di kolom malam tempat rencananya dibuat.
// Di ponsel hanya satu hari yang tampil, dipilih lewat deret tanggal di atas.

const PX_JAM = 56;
const pxMenit = PX_JAM / 60;

/** Menit di garis waktu malam: 00.35 menjadi 24.35. */
const malam = (hhmm: string) => {
  const m = toMin(hhmm);
  return m < 12 * 60 ? m + 1440 : m;
};
const jamLabel = (m: number) => idTime(fromMin(m % 1440));

const STATUS: Record<string, string> = {
  selesai: "tuntas",
  dihentikan: "berhenti di tengah",
  dilewati: "dilewati",
  ditunda: "ditunda",
  belum: "belum dimulai",
};

function rentangJam(hari: HariKalender[], sekarang: number | null) {
  const awal: number[] = [];
  const akhir: number[] = [];
  for (const h of hari) {
    for (const s of h.sesi) {
      awal.push(malam(s.mulai));
      akhir.push(malam(s.mulai) + s.durasi);
    }
    // Sisakan satu jam setelah jam berhenti supaya area waktu tidur terlihat.
    if (h.jamBerhenti) akhir.push(malam(h.jamBerhenti) + 60);
  }
  if (sekarang !== null) akhir.push(sekarang + 30);
  const mulai = Math.min(18 * 60, ...awal.map((m) => Math.floor(m / 60) * 60));
  const selesai = Math.min(28 * 60, Math.max(24 * 60, ...akhir.map((m) => Math.ceil(m / 60) * 60)));
  return { mulai, selesai };
}

export function MingguGrid({ hari, sekarangMin }: { hari: HariKalender[]; sekarangMin: number }) {
  const idxHariIni = hari.findIndex((h) => h.hariIni);
  const awalPilih = idxHariIni >= 0 ? idxHariIni : Math.max(0, hari.findIndex((h) => h.sesi.length || h.tenggat.length));
  const [pilih, setPilih] = useState(awalPilih);
  // Garis "sekarang" hanya di jam malam, di kolom hari ini (rencana yang dibuat lewat tengah malam
  // juga tercatat di tanggal hari ini, jadi 00.10 tampil sebagai 24.10 di kolom yang sama).
  // Pagi dan siang tidak masuk rentang kisi.
  const idxSekarang = idxHariIni >= 0 && (sekarangMin < 4 * 60 || sekarangMin >= 12 * 60) ? idxHariIni : -1;
  const sekarang = idxSekarang >= 0 ? (sekarangMin < 4 * 60 ? sekarangMin + 1440 : sekarangMin) : null;
  const { mulai, selesai } = rentangJam(hari, sekarang);
  const jam = Array.from({ length: (selesai - mulai) / 60 }, (_, i) => mulai + i * 60);
  const tinggi = (selesai - mulai) * pxMenit;
  const sembunyi = (i: number) => (i === pilih ? "" : "max-md:hidden");
  const kolom = "grid grid-cols-[3.25rem_minmax(0,1fr)] md:grid-cols-[3.25rem_repeat(7,minmax(0,1fr))]";

  return (
    <div>
      {/* Ponsel: pilih satu hari. */}
      <div role="group" aria-label="Pilih hari" className="mb-3 grid grid-cols-7 gap-1 md:hidden">
        {hari.map((h, i) => {
          const nama = HARI[new Date(`${h.tanggal}T00:00:00Z`).getUTCDay()].slice(0, 3);
          const on = i === pilih;
          const ada = h.tenggat.some((t) => t.status === "aktif");
          return (
            <button
              key={h.tanggal}
              type="button"
              aria-pressed={on}
              onClick={() => setPilih(i)}
              className={`flex min-h-14 flex-col items-center justify-center rounded-xl text-[12px] transition-colors ${
                on ? "bg-iris text-white" : h.hariIni ? "bg-sky text-iris" : "text-ink-2 hover:bg-mist"
              }`}
            >
              <span>{nama}</span>
              <span className="text-base font-bold tabular-nums">{Number(h.tanggal.slice(8))}</span>
              <span aria-hidden className={`mt-0.5 size-1.5 rounded-full ${ada ? (on ? "bg-white" : "bg-amber-500") : "bg-transparent"}`} />
              {ada && <span className="sr-only">, ada tenggat</span>}
            </button>
          );
        })}
      </div>

      <div className="overflow-hidden rounded-2xl border border-line bg-white">
        {/* Kepala kolom: hari dan tanggal. */}
        <div className={`${kolom} border-b border-line`}>
          <div aria-hidden />
          {hari.map((h, i) => {
            const nama = HARI[new Date(`${h.tanggal}T00:00:00Z`).getUTCDay()].slice(0, 3);
            return (
              <div key={h.tanggal} className={`border-l border-line px-1 py-2.5 text-center ${sembunyi(i)}`}>
                <p className={`text-[12px] font-medium ${h.hariIni ? "text-iris" : "text-ink-2"}`}>{nama}</p>
                <p
                  className={`mx-auto mt-0.5 grid size-9 place-items-center rounded-full text-lg font-bold tabular-nums ${
                    h.hariIni ? "bg-iris text-white" : h.lalu ? "text-ink-2" : "text-ink"
                  }`}
                >
                  {Number(h.tanggal.slice(8))}
                </p>
              </div>
            );
          })}
        </div>

        {/* Baris tenggat, seperti acara sepanjang hari. */}
        <div className={`${kolom} border-b border-line bg-bg/60`}>
          <div className="flex items-start justify-end px-1.5 pt-2 text-[11px] font-medium text-ink-2">Tenggat</div>
          {hari.map((h, i) => (
            <ul key={h.tanggal} aria-label={`Tenggat ${h.tanggal}`} className={`min-h-11 space-y-1 border-l border-line p-1 ${sembunyi(i)}`}>
              {h.tenggat.map((t) => (
                <li
                  key={t.id}
                  title={`${idTime(t.jam)} ${t.judul}`}
                  className={`flex items-start gap-1 rounded-md px-1.5 py-1 text-[12px] leading-snug ${
                    t.status === "selesai" ? "bg-mist text-ink-2 line-through decoration-ink-2/40" : "bg-amber-100 text-amber-950"
                  }`}
                >
                  {t.status === "selesai" ? (
                    <IconCheck className="mt-px size-3 shrink-0 text-green-600" />
                  ) : (
                    <IconFlag className="mt-px size-3 shrink-0 text-amber-700" />
                  )}
                  <span className="min-w-0 break-words">
                    <span className="sr-only">{t.status === "selesai" ? "Selesai: " : ""}</span>
                    <b className="font-semibold tabular-nums">{idTime(t.jam)}</b> {t.judul}
                  </span>
                </li>
              ))}
            </ul>
          ))}
        </div>

        {/* Kisi jam malam. */}
        <div className={`${kolom} relative`}>
          <div className="relative" style={{ height: tinggi }} aria-hidden>
            {jam.map((m, i) => (
              <span key={m} className="absolute right-1.5 -translate-y-1/2 text-[11px] tabular-nums text-ink-2" style={{ top: i === 0 ? 8 : (m - mulai) * pxMenit }}>
                {jamLabel(m)}
              </span>
            ))}
          </div>
          {hari.map((h, i) => (
            <KolomHari key={h.tanggal} h={h} mulai={mulai} tinggi={tinggi} jam={jam} sekarang={i === idxSekarang ? sekarang : null} className={sembunyi(i)} />
          ))}
        </div>
      </div>
    </div>
  );
}

function KolomHari({
  h,
  mulai,
  tinggi,
  jam,
  sekarang,
  className,
}: {
  h: HariKalender;
  mulai: number;
  tinggi: number;
  jam: number[];
  sekarang: number | null;
  className: string;
}) {
  const y = (m: number) => (m - mulai) * pxMenit;
  const stop = h.jamBerhenti ? malam(h.jamBerhenti) : null;
  const label = `${HARI[new Date(`${h.tanggal}T00:00:00Z`).getUTCDay()]}, ${Number(h.tanggal.slice(8))}`;
  return (
    <section aria-label={label} aria-current={h.hariIni ? "date" : undefined} className={`relative border-l border-line ${h.lalu ? "bg-slate-50/60" : ""} ${className}`} style={{ height: tinggi }}>
      {jam.slice(1).map((m) => (
        <div key={m} aria-hidden className="absolute inset-x-0 border-t border-line/70" style={{ top: y(m) }} />
      ))}

      {stop !== null && (
        <>
          {/* Waktu tidur: area setelah jam berhenti tidak dipakai untuk sesi. */}
          <div aria-hidden className="absolute inset-x-0 bottom-0 bg-[repeating-linear-gradient(135deg,transparent_0_6px,rgb(37_32_107/0.05)_6px_12px)]" style={{ top: y(stop) }} />
          <div className="absolute inset-x-0 border-t-2 border-dashed border-amber-500" style={{ top: y(stop) }}>
            <p className="absolute right-1 top-0.5 flex items-center gap-1 rounded bg-white/90 px-1 text-[11px] font-semibold text-amber-800">
              <IconMoon className="size-3 shrink-0" />
              <span className="tabular-nums">{idTime(h.jamBerhenti!)}</span>
              <span className="sr-only">jam berhenti{h.dariRencana ? "" : ", dari jam bangun di Pengaturan"}</span>
            </p>
          </div>
        </>
      )}

      <ol aria-label="Sesi belajar">
        {h.sesi.map((s, i) => (
          <Blok key={i} s={s} top={y(malam(s.mulai))} lalu={h.lalu} />
        ))}
      </ol>
      {h.sesi.length === 0 && !h.lalu && h.hariIni && (
        <p className="absolute inset-x-1.5 top-2 text-[12px] text-ink-2">Belum ada rencana malam ini</p>
      )}

      {sekarang !== null && sekarang >= mulai && (
        <div aria-hidden className="absolute inset-x-0 z-10 border-t-2 border-iris" style={{ top: y(sekarang) }}>
          <span className="absolute -left-1.5 -top-[7px] size-3 rounded-full bg-iris" />
        </div>
      )}
    </section>
  );
}

function Blok({ s, top, lalu }: { s: SesiKalender; top: number; lalu: boolean }) {
  const akhir = malam(s.mulai) + s.durasi;
  const tuntas = s.status === "selesai";
  const gagal = s.status !== null && !tuntas && s.status !== "belum";
  const tinggi = Math.max(22, s.durasi * pxMenit - 2);
  const ringkas = tinggi < 44;
  const gaya = tuntas
    ? "bg-iris text-white"
    : gagal || (lalu && s.status !== "selesai")
      ? "border border-dashed border-ink-2/40 bg-mist text-ink-2"
      : "border border-iris/30 bg-sky text-iris-2";
  return (
    <li
      className={`absolute inset-x-1 overflow-hidden rounded-lg px-1.5 py-1 text-[12px] leading-tight ${gaya}`}
      style={{ top: top + 1, height: tinggi }}
      title={`${idTime(s.mulai)} sampai ${jamLabel(akhir)}, ${s.tugas}${s.status ? `, ${STATUS[s.status]}` : ""}`}
    >
      {/* Judul dua baris hanya kalau masih ada ruang untuk jamnya. */}
      <p className="flex min-w-0 items-start gap-1 font-semibold">
        {tuntas && <IconCheck className="mt-px size-3 shrink-0" />}
        <span className={tinggi >= 64 ? "line-clamp-2" : "truncate"}>{s.tugas}</span>
      </p>
      {!ringkas && (
        <p className="mt-0.5 tabular-nums opacity-85">
          {idTime(s.mulai)} sampai {jamLabel(akhir)}
        </p>
      )}
      <span className="sr-only">
        , {idTime(s.mulai)} sampai {jamLabel(akhir)}
        {s.status ? `, ${STATUS[s.status]}` : ""}
      </span>
    </li>
  );
}

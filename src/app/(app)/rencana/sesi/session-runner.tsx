"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { Spinner } from "@/components/app/field";
import { IconCheck, IconCoffee, IconList, IconPause, IconPlay, IconSkip, IconStop, IconTarget } from "@/components/app/icons";
import { Alert, CardTitle, IconChip, ProgressBar, btn } from "@/components/ui";
import { hitungKegiatan, lamaKegiatan, rekomendasiJeda, saranTambahJeda, type KondisiJeda, type RiwayatJeda } from "@/lib/plan/jeda";
import { hitungPenyesuaian, terapkanPenyesuaian, type Penyesuaian } from "@/lib/plan/pulih";
import * as T from "@/lib/plan/timer";
import { fromMin, idTime, onTimeline, toMin } from "@/lib/time";
import { simpanPenyesuaian, simpanRekap } from "./actions";
import { PanduMata } from "./pandu-mata";
import { UmpanBalik, type FeedbackAwal } from "./umpan-balik";

// Progres timer disimpan di localStorage (per rencana), jadi tetap ada saat halaman dimuat ulang.
// Waktu dihitung dari jam: tab yang ditutup lalu dibuka lagi langsung menyusul.

const PREFIX = "studivo_timer_";

function IconClockLocal() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

const listeners = new Set<() => void>();
function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

function bunyikan(ctx: AudioContext, naik: boolean) {
  const nada = naik ? [660, 880] : [880, 660];
  nada.forEach((f, k) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const t0 = ctx.currentTime + k * 0.22;
    o.type = "sine";
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.18, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.2);
    o.connect(g).connect(ctx.destination);
    o.start(t0);
    o.stop(t0 + 0.22);
  });
}

const PENGUMUMAN: Record<T.TimerEvent, string> = {
  "sesi-habis": "Sesi selesai. Jeda dimulai, lepas dulu dari layar.",
  "jeda-habis": "Jeda selesai. Mulai sesi berikutnya saat kamu siap.",
  "semua-selesai": "Semua sesi malam ini selesai.",
};

export function SessionRunner({
  planId,
  langkah,
  jamSekarang,
  jamBerhenti,
  kondisi,
  riwayat,
  feedback,
  rekapServer,
}: {
  planId: string;
  langkah: T.Langkah[];
  jamSekarang: string;
  jamBerhenti: string;
  kondisi: KondisiJeda;
  riwayat: RiwayatJeda;
  feedback: FeedbackAwal | null;
  rekapServer: T.Rekap | null;
}) {
  const key = PREFIX + planId;
  const raw = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(key),
    () => undefined,
  );
  const state = useMemo(() => (raw === undefined ? null : T.bacaTimer(raw, langkah)), [raw, langkah]);
  // Langkah yang berlaku: hasil penyesuaian jadwal jika ada. `langkah` tetap rencana awal untuk rekap.
  const L = useMemo(() => (state ? T.langkahBerlaku(state, langkah) : langkah), [state, langkah]);

  const simpan = useCallback(
    (s: T.TimerState) => {
      localStorage.setItem(key, JSON.stringify(s));
      listeners.forEach((l) => l());
    },
    [key],
  );

  const [now, setNow] = useState<number | null>(null);
  const [bunyi, setBunyi] = useState(true);
  const [umum, setUmum] = useState("");
  const audioRef = useRef<AudioContext | null>(null);
  const bunyiRef = useRef(true);
  const soundId = useId();

  // Bersihkan progres rencana lama.
  useEffect(() => {
    for (let k = localStorage.length - 1; k >= 0; k--) {
      const name = localStorage.key(k);
      if (name?.startsWith(PREFIX) && name !== key) localStorage.removeItem(name);
    }
  }, [key]);

  // Detak jam: menyusul langkah yang habis, membunyikan penanda, mengumumkan ke pembaca layar.
  useEffect(() => {
    const tick = () => {
      const t = Date.now();
      setNow(t);
      const tersimpan = localStorage.getItem(key);
      if (tersimpan === null) return;
      const s0 = T.bacaTimer(tersimpan, langkah);
      const r = T.sinkron(s0, T.langkahBerlaku(s0, langkah), t);
      if (!r.events.length) return;
      simpan(r.state);
      const terakhir = r.events[r.events.length - 1];
      setUmum(PENGUMUMAN[terakhir]);
      if (bunyiRef.current && audioRef.current) bunyikan(audioRef.current, terakhir === "jeda-habis");
    };
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 250);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [key, langkah, simpan]);

  // Catat tab ditinggalkan saat sesi berjalan (bukan saat jeda).
  useEffect(() => {
    const onVis = () => {
      if (!document.hidden) return;
      const tersimpan = localStorage.getItem(key);
      if (tersimpan === null) return;
      const s = T.bacaTimer(tersimpan, langkah);
      const next = T.catatTinggalTab(s, T.langkahBerlaku(s, langkah));
      if (next !== s) simpan(next);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [key, langkah, simpan]);

  // Kirim rekap ke server saat malam selesai (dikirim ulang hanya jika angkanya berubah).
  const terkirimRef = useRef<string | null>(null);
  const rekapLokal = state && raw !== null ? T.rekap(state, langkah) : null;
  const kegiatan =
    state && raw !== null
      ? hitungKegiatan(
          T.jedaDijalani(state, L).map((k) => ({
            indeks: k,
            ke: L.slice(0, k + 1).filter((l) => l.jenis === "jeda").length,
            menit: L[k].menit,
          })),
          state.kegiatanSelesai ?? [],
          kondisi,
          riwayat,
          state.nilaiKegiatan ?? {},
        )
      : null;
  const rekapJson =
    state?.status === "selesai" && rekapLokal
      ? JSON.stringify({ ...rekapLokal, jedaDitambah: state.jedaDitambah ?? 0, kegiatanJeda: kegiatan })
      : null;
  useEffect(() => {
    if (!rekapJson || terkirimRef.current === rekapJson) return;
    terkirimRef.current = rekapJson;
    const r = JSON.parse(rekapJson) as T.Rekap & { jedaDitambah: number; kegiatanJeda: NonNullable<typeof kegiatan> };
    simpanRekap({
      jedaDitambah: r.jedaDitambah,
      kegiatanJeda: r.kegiatanJeda,
      sesi: r.sesi,
      planId,
      fokusMenit: r.fokusMenit,
      sesiTuntas: r.sesiTuntas,
      jedaDiambil: r.jedaDiambil,
      kaliDitahan: r.kaliDitahan,
      kaliTinggalTab: r.kaliTinggalTab,
    }).catch(() => {
      terkirimRef.current = null; // dicoba lagi saat render berikutnya
    });
  }, [rekapJson, planId]);

  const jalan = state?.status === "jalan";

  // Layar tetap menyala selama timer berjalan (jika browser mendukung).
  useEffect(() => {
    if (!jalan || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let batal = false;
    navigator.wakeLock
      .request("screen")
      .then((l) => {
        if (batal) l.release().catch(() => {});
        else lock = l;
      })
      .catch(() => {});
    return () => {
      batal = true;
      lock?.release().catch(() => {});
    };
  }, [jalan]);

  // Penyesuaian jadwal: disimpan dulu ke server (diperiksa ulang di sana), baru dipakai timer.
  const [pulihPending, startPulih] = useTransition();
  const [pulihError, setPulihError] = useState<string | null>(null);
  function pakaiPenyesuaian(p: Penyesuaian) {
    setPulihError(null);
    startPulih(async () => {
      const res = await simpanPenyesuaian({ planId, sesi: p.rencana.sesi, ditunda: p.rencana.ditunda }).catch(() => ({
        ok: false as const,
        error: "Jadwal baru belum tersimpan. Periksa koneksimu, lalu coba lagi.",
      }));
      if (!res.ok) return setPulihError(res.error);
      simpan(terapkanPenyesuaian(T.bacaTimer(localStorage.getItem(key), langkah), p, Date.now()));
      setUmum(p.langkahBaru.some((l, k) => k >= (state?.i ?? 0) && l.jenis === "sesi") ? "Jadwal disesuaikan." : "Sesi yang tersisa ditunda.");
    });
  }

  /** Tandai kegiatan sudah dilakukan (dari panduan), tanpa membatalkan tanda yang sudah ada. */
  const tandaiSudah = useCallback(
    (jenis: string) => {
      const cur = T.bacaTimer(localStorage.getItem(key), langkah);
      if (!(cur.kegiatanSelesai ?? []).includes(`${cur.i}:${jenis}`)) simpan(T.tandaiKegiatan(cur, jenis));
    },
    [key, langkah, simpan],
  );
  const mataSelesai = useCallback(() => tandaiSudah("mata"), [tandaiSudah]);

  // Sisa waktu di judul tab.
  const aktif = state ? L[state.i] : undefined;
  // Dibatasi durasi langkah: `now` bisa tertinggal satu detak dari waktu tombol ditekan.
  const sisa = state && now !== null && aktif ? Math.min(T.sisaMs(state, now), T.menitLangkah(state, L) * 60_000) : 0;
  const judulTab = jalan && aktif ? `${T.formatJam(sisa)} · ${aktif.jenis === "sesi" ? aktif.tugas : "Jeda"}` : null;
  useEffect(() => {
    if (!judulTab) return;
    const asli = document.title;
    document.title = judulTab;
    return () => {
      document.title = asli;
    };
  }, [judulTab]);

  if (!state || now === null) {
    return <div aria-busy="true" aria-label="Memuat timer" className="h-[480px] animate-pulse rounded-2xl bg-slate-200/60" />;
  }

  function siapkanAudio() {
    if (!bunyiRef.current) return;
    try {
      audioRef.current ??= new AudioContext();
      void audioRef.current.resume();
    } catch {
      // Browser tanpa Web Audio: timer tetap jalan tanpa bunyi.
    }
  }

  const sesiTotal = langkah.filter((l) => l.jenis === "sesi").length;
  const ditundaUlang = langkah.filter((l): l is Extract<T.Langkah, { jenis: "sesi" }> => l.jenis === "sesi" && (state.ditundaUlang ?? []).includes(l.no));

  // Belum mulai tapi umpan balik sudah dikirim (mis. dari perangkat lain), atau malam sudah diakhiri.
  if (state.status === "selesai" || (raw === null && feedback)) {
    const bisaLanjut = state.status === "selesai" && state.i < L.length;
    return (
      <UmpanBalik
        planId={planId}
        sesiTotal={sesiTotal}
        tuntas={raw === null && feedback ? feedback.sesiSelesai : state.tuntas.length}
        rekap={rekapLokal ?? rekapServer}
        awal={feedback}
        onLanjut={bisaLanjut ? () => simpan(T.lanjutkan(state, L)) : undefined}
        onUlang={() => simpan(T.awal(langkah))}
      />
    );
  }

  if (!aktif) return null;
  const isJeda = aktif.jenis === "jeda";
  const berikut = L.slice(state.i + 1).find((l) => l.jenis === "sesi");
  const panjang = T.menitLangkah(state, L);
  const progres = Math.min(1, Math.max(0, 1 - sisa / (panjang * 60_000)));

  const anchor = toMin(jamSekarang);
  const d = new Date(now);
  const nowMin = onTimeline(fromMin(d.getHours() * 60 + d.getMinutes()), anchor);
  const stopMin = onTimeline(jamBerhenti, anchor);
  const perkiraan = nowMin + T.sisaRencanaMenit(state, L, now);
  const usulan = hitungPenyesuaian(state, L, now, nowMin, stopMin);
  const tawarkan = usulan && state.tolakPenyesuaian !== usulan.tanda ? usulan : null;

  const tone = isJeda ? "teal" : "blue";
  const jedaKe = L.slice(0, state.i + 1).filter((l) => l.jenis === "jeda").length;
  const longgar = stopMin - perkiraan;
  const habisJeda = state.status === "siap" && state.i > 0 && L[state.i - 1]?.jenis === "jeda";
  const tawaran =
    isJeda && !state.jedaUlang && (state.ekstraMenit ?? 0) === 0
      ? saranTambahJeda({
          level: kondisi.level,
          ke: jedaKe,
          sesiTab: state.sesiTab ?? 0,
          sesiTahan: state.sesiTahan ?? 0,
          longgarMenit: longgar,
        })
      : null;
  const kembali = new Date(now + sisa);
  const jamKembali = `${String(kembali.getHours()).padStart(2, "0")}.${String(kembali.getMinutes()).padStart(2, "0")}`;

  return (
    <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
      <section
        aria-labelledby="timer-judul"
        className={`card p-6 transition-colors duration-500 sm:p-8 ${isJeda ? "border-teal-200 bg-teal-50/40" : ""}`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <IconChip tone={tone}>{isJeda ? <IconCoffee /> : <IconTarget />}</IconChip>
            <div>
              <p className={`text-sm font-semibold ${isJeda ? "text-teal-700" : "text-iris"}`}>
                {isJeda ? "Jeda · jauh dari layar" : `Sesi ${aktif.no} dari ${sesiTotal}`}
              </p>
              <p className="text-xs text-ink-2">
                {panjang} menit
                {state.status === "berhenti" && " · ditahan"}
              </p>
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
              jalan ? (isJeda ? "bg-teal-100 text-teal-700" : "bg-sky text-iris") : "bg-mist text-ink-2"
            }`}
          >
            <span aria-hidden className={`size-1.5 rounded-full ${jalan ? (isJeda ? "bg-teal-500" : "bg-iris") + " animate-pulse" : "bg-slate-400"}`} />
            {jalan ? "Berjalan" : state.status === "berhenti" ? "Ditahan" : "Belum mulai"}
          </span>
        </div>

        <h2 id="timer-judul" className="mt-6 text-2xl font-extrabold leading-tight tracking-tight text-balance sm:text-3xl">
          {isJeda ? (state.jedaUlang ? `${panjang} menit tambahan` : `${panjang} menit tanpa layar`) : aktif.tugas}
        </h2>
        <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-ink-2">
          {isJeda ? (
            <>
              Kembali belajar jam <b className="font-semibold text-ink tabular-nums">{jamKembali}</b>
              {berikut ? `: ${berikut.tugas}, ${berikut.menit} menit.` : "."}
            </>
          ) : (
            aktif.alasan
          )}
        </p>


        <div className="mt-7 rounded-2xl border border-line bg-white p-5 sm:p-6">
          <p
            role="timer"
            aria-label={`Sisa waktu ${T.formatJam(sisa)}`}
            className={`text-center text-[4.5rem] font-extrabold leading-none tracking-tight tabular-nums sm:text-[6.5rem] ${
              isJeda ? "text-teal-700" : "text-ink"
            }`}
          >
            {T.formatJam(sisa)}
          </p>
          <ProgressBar
            className="mt-5 h-2.5"
            tone={tone}
            value={Math.round(progres * 100)}
            label={isJeda ? "Kemajuan jeda ini" : "Kemajuan sesi ini"}
          />
          <p className="mt-2 flex justify-between text-xs tabular-nums text-ink-2">
            <span>{Math.round(progres * 100)}% berjalan</span>
            <span>dari {panjang} menit</span>
          </p>
        </div>

        {habisJeda && (
          <div role="status" className="mt-5 rounded-xl border border-green-200 bg-green-50 p-4">
            <p className="font-semibold text-green-900">Jeda selesai. Siap lanjut?</p>
            {longgar >= 5 ? (
              <>
                <p className="mt-1 text-sm text-green-900">
                  Kalau masih capek, tambah 5 menit. Rencanamu tetap selesai sebelum jam berhenti.
                </p>
                <button
                  type="button"
                  onClick={() => simpan(T.jedaLagi(state, L, 5, Date.now()))}
                  className={btn("secondary", "md", "mt-3")}
                >
                  <IconCoffee className="size-4" />
                  Tambah jeda 5 menit
                </button>
              </>
            ) : (
              <p className="mt-1 text-sm text-green-900">
                Waktu sebelum jam berhenti tidak cukup untuk jeda tambahan
                {kondisi.level === "tinggi" ? ". Kalau masih capek, akhiri saja malam ini." : "."}
              </p>
            )}
          </div>
        )}

        {tawaran && (
          <div role="status" className="mt-5 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-amber-900">
              <b className="font-semibold">Saran: tambah {tawaran.menit} menit jeda.</b> {tawaran.alasan}
            </p>
            <button
              type="button"
              onClick={() => simpan(T.tambahJeda(state, L, tawaran.menit))}
              className={btn("secondary", "md", "shrink-0")}
            >
              Tambah {tawaran.menit} menit
            </button>
          </div>
        )}
        {isJeda && !state.jedaUlang && (state.ekstraMenit ?? 0) > 0 && (
          <p className="mt-4 text-sm text-teal-800">Jeda ditambah {state.ekstraMenit} menit.</p>
        )}

        {tawarkan && (
          <KartuPenyesuaian
            p={tawarkan}
            jamBerhenti={jamBerhenti}
            pending={pulihPending}
            error={pulihError}
            onPakai={() => pakaiPenyesuaian(tawarkan)}
            onTolak={() => {
              setPulihError(null);
              simpan({ ...state, tolakPenyesuaian: tawarkan.tanda });
            }}
          />
        )}

        <div className="mt-6 flex flex-wrap items-center gap-2">
          {state.status === "jalan" ? (
            <button type="button" onClick={() => simpan(T.tahan(state, L, Date.now()))} className={btn("primary", "lg")}>
              <IconPause />
              Tahan
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                siapkanAudio();
                simpan(T.mulai(state, L, Date.now()));
              }}
              className={btn("primary", "lg")}
            >
              <IconPlay />
              {state.status === "berhenti" ? "Lanjutkan" : isJeda ? "Mulai jeda" : `Mulai sesi ${aktif.no}`}
            </button>
          )}
          {!isJeda && state.status !== "siap" && (
            <button type="button" onClick={() => simpan(T.tuntaskan(state, L, Date.now()))} className={btn("secondary", "lg")}>
              <IconCheck />
              Sudah selesai
            </button>
          )}
          <button type="button" onClick={() => simpan(T.lewati(state, L, Date.now()))} className={btn("ghost", "lg")}>
            <IconSkip />
            {isJeda ? "Lewati jeda" : "Lewati sesi"}
          </button>
        </div>
        {isJeda && (
          <ol aria-label="Saran kegiatan selama jeda" className="mt-6 space-y-2.5 border-t border-teal-200 pt-6">
            {rekomendasiJeda(kondisi, jedaKe, aktif.menit, riwayat).map((k, n) => {
              const kunci = `${state.i}:${k.jenis}`;
              const sudah = (state.kegiatanSelesai ?? []).includes(kunci);
              const nilai = state.nilaiKegiatan?.[kunci];
              return (
              <li
                key={k.jenis}
                className={`flex gap-3 rounded-xl border p-3.5 transition-colors ${sudah ? "border-green-300 bg-green-50" : "border-teal-200 bg-white"}`}
              >
                <span
                  className={`grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold ${
                    sudah ? "bg-green-600 text-white" : "bg-teal-100 text-teal-700"
                  }`}
                >
                  {sudah ? <IconCheck className="size-4" /> : n + 1}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-baseline gap-x-2 text-[15px] font-semibold">
                    {k.judul}
                    <span className="text-xs font-medium text-teal-700">{lamaKegiatan(k.detik)}</span>
                  </p>
                  <p className="mt-0.5 text-sm leading-relaxed text-ink">{k.cara}</p>
                  <p className="mt-1 text-xs text-ink-2">{k.alasan}</p>
                  {k.jenis === "mata" && !sudah && (
                    <div className="mt-3">
                      <PanduMata onSelesai={mataSelesai} />
                    </div>
                  )}
                  {sudah && (
                    <fieldset className="mt-3 flex flex-wrap items-center gap-2">
                      <legend className="sr-only">Apakah {k.judul.toLowerCase()} membantu?</legend>
                      <span aria-hidden className="w-full text-sm text-ink-2 sm:w-auto">
                        Membantu?
                      </span>
                      {([true, false] as const).map((v) => (
                        <button
                          key={String(v)}
                          type="button"
                          aria-pressed={nilai === v}
                          onClick={() => simpan(T.nilaiKegiatan(state, k.jenis, v))}
                          className={`h-11 rounded-lg px-3.5 text-sm font-semibold transition-colors ${
                            nilai === v
                              ? v
                                ? "bg-green-700 text-white hover:bg-green-800"
                                : "bg-slate-700 text-white hover:bg-slate-800"
                              : "border border-line bg-white text-ink hover:bg-mist"
                          }`}
                        >
                          {v ? "Ya, membantu" : "Kurang membantu"}
                        </button>
                      ))}
                    </fieldset>
                  )}
                </div>
                <button
                  type="button"
                  aria-pressed={sudah}
                  aria-label={`${k.judul}: ${sudah ? "sudah dilakukan" : "tandai sudah dilakukan"}`}
                  onClick={() => simpan(T.tandaiKegiatan(state, k.jenis))}
                  className={`h-11 shrink-0 self-start rounded-lg px-4 text-sm font-semibold transition-colors sm:self-center ${
                    sudah ? "bg-green-600 text-white hover:bg-green-700" : "border border-line bg-white text-ink hover:bg-mist"
                  }`}
                >
                  {sudah ? "Sudah dilakukan" : "Tandai selesai"}
                </button>
                </div>
              </li>
              );
            })}
          </ol>
        )}
      </section>

      <aside className="flex flex-col gap-5">
        <section aria-labelledby="urutan-judul" className="card p-5 sm:p-6">
          <CardTitle
            id="urutan-judul"
            icon={<IconList />}
            tone="violet"
            title="Urutan malam ini"
            sub={`${state.tuntas.length} dari ${sesiTotal} sesi tuntas${state.disesuaikanPada ? `, jadwal disesuaikan ${idTime(T.jamDari(state.disesuaikanPada))}` : ""}`}
          />
          <ol className="mt-5">
            {L.map((l, k) => {
              const lalu = k < state.i;
              const kini = k === state.i;
              if (l.jenis === "jeda") {
                return (
                  <li
                    key={k}
                    className={`ml-3 border-l-2 border-dashed border-line py-1.5 pl-5 text-xs ${kini ? "font-semibold text-teal-700" : "text-ink-2"}`}
                  >
                    Jeda {l.menit} menit
                  </li>
                );
              }
              const tuntas = state.tuntas.includes(l.no);
              const dilewati = state.dilewati.includes(l.no);
              return (
                <li
                  key={k}
                  className={`-mx-2 flex items-center gap-3 rounded-lg px-2 py-2 ${kini ? "bg-sky" : ""}`}
                  aria-current={kini ? "step" : undefined}
                >
                  <span
                    aria-hidden
                    className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold ${
                      tuntas
                        ? "bg-green-500 text-white"
                        : dilewati
                          ? "bg-slate-200 text-ink-2"
                          : kini
                            ? "bg-iris text-white"
                            : "border-2 border-line bg-white text-ink-2"
                    }`}
                  >
                    {tuntas ? <IconCheck className="size-3.5" /> : l.no}
                  </span>
                  <span
                    className={`min-w-0 flex-1 truncate text-sm ${kini ? "font-semibold" : ""} ${lalu && !tuntas ? "text-ink-2 line-through" : ""}`}
                  >
                    {l.tugas}
                  </span>
                  <span className="shrink-0 text-xs tabular-nums text-ink-2">{l.menit} mnt</span>
                  <span className="sr-only">{tuntas ? "(selesai)" : dilewati ? "(dilewati)" : kini ? "(sekarang)" : ""}</span>
                </li>
              );
            })}
          </ol>
          {ditundaUlang.length > 0 && (
            <div className="mt-4 border-t border-line pt-4">
              <p className="text-xs font-semibold text-ink-2">Ditunda karena tidak muat sebelum jam berhenti</p>
              <ul className="mt-2 space-y-1">
                {ditundaUlang.map((l) => (
                  <li key={l.no} className="flex items-center gap-3 text-sm text-ink-2">
                    <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-slate-200 text-xs font-bold">
                      {l.no}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{l.tugas}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section aria-labelledby="jam-judul" className="card p-5 sm:p-6">
          <CardTitle id="jam-judul" icon={<IconClockLocal />} tone="amber" title="Jam berhenti" sub="Perkiraan dari sesi dan jeda yang tersisa" />
          <dl className="mt-5 grid grid-cols-2 gap-3">
            <div className="flex flex-col-reverse rounded-xl bg-mist px-4 py-3">
              <dt className="text-xs text-ink-2">Perkiraan selesai</dt>
              <dd className="text-xl font-bold tabular-nums">{idTime(fromMin(perkiraan))}</dd>
            </div>
            <div className="flex flex-col-reverse rounded-xl bg-mist px-4 py-3">
              <dt className="text-xs text-ink-2">Berhenti</dt>
              <dd className="text-xl font-bold tabular-nums">{idTime(jamBerhenti)}</dd>
            </div>
          </dl>
          {nowMin >= stopMin ? (
            <Alert tone="red" role="status" className="mt-4" title="Sudah lewat jam berhenti.">
              Simpan pekerjaanmu. Sisanya bisa dilanjutkan besok.
            </Alert>
          ) : perkiraan > stopMin ? (
            <Alert tone="amber" role="status" className="mt-4">
              {tawarkan
                ? "Sisa rencana selesai setelah jam berhenti. Lihat usulan jadwal baru di kartu timer."
                : usulan
                  ? "Kamu tetap memakai jadwal lama. Kalau ingin selesai sebelum jam berhenti, lewati satu sesi."
                  : "Sisa rencana selesai setelah jam berhenti. Usulan jadwal baru muncul setelah sesi atau jeda ini selesai."}
            </Alert>
          ) : null}

          <div className="mt-5 flex items-center justify-between gap-4 border-t border-line pt-4">
            <label htmlFor={soundId} className="text-sm">
              Bunyi saat sesi atau jeda habis
            </label>
            <button
              id={soundId}
              type="button"
              role="switch"
              aria-checked={bunyi}
              onClick={() => {
                bunyiRef.current = !bunyi;
                setBunyi(!bunyi);
              }}
              className="grid h-11 w-14 shrink-0 place-items-center rounded-full"
            >
              <span aria-hidden className={`relative h-7 w-12 rounded-full transition-colors ${bunyi ? "bg-iris" : "bg-ink-2"}`}>
                <span
                  className={`absolute left-0 top-1 size-5 rounded-full bg-white shadow transition-transform ${bunyi ? "translate-x-6" : "translate-x-1"}`}
                />
              </span>
            </button>
          </div>

          <div className="mt-4 grid gap-2">
            <button type="button" onClick={() => simpan(T.akhiri(state, L, Date.now()))} className={btn("secondary", "md", "w-full")}>
              <IconStop className="size-4" />
              Akhiri malam ini
            </button>
            <Link href="/rencana" className={btn("ghost", "md", "w-full")}>
              Lihat rencana
            </Link>
          </div>
        </section>
      </aside>

      <p className="sr-only" aria-live="assertive">
        {umum}
      </p>
    </div>
  );
}
/** Usulan jadwal baru saat sisa rencana tidak muat sebelum jam berhenti. Jam berhenti tidak ikut digeser. */
function KartuPenyesuaian({
  p,
  jamBerhenti,
  pending,
  error,
  onPakai,
  onTolak,
}: {
  p: Penyesuaian;
  jamBerhenti: string;
  pending: boolean;
  error: string | null;
  onPakai: () => void;
  onTolak: () => void;
}) {
  const judulId = useId();
  const semuaDitunda = p.rencana.sesi.length === 0;
  return (
    <section aria-labelledby={judulId} className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-4 sm:p-5">
      <h3 id={judulId} className="font-bold text-amber-950">
        Sisa rencana selesai {idTime(fromMin(p.selesaiLama))}, lewat jam berhenti {idTime(jamBerhenti)}
      </h3>
      <p className="mt-1 text-sm leading-relaxed text-amber-950">
        {semuaDitunda
          ? "Tidak ada sesi yang masih muat sebelum jam berhenti. Sisanya bisa ditunda ke malam lain."
          : `Dengan jadwal ini kamu selesai ${idTime(fromMin(p.selesaiBaru))}. Jam berhenti tidak berubah.`}
      </p>
      <ul className="mt-3 divide-y divide-amber-200 rounded-lg border border-amber-200 bg-white text-sm">
        {p.tetap.map((x) => (
          <li key={x.no} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-3.5 py-2.5">
            <span className="min-w-0 font-medium">
              Sesi {x.no}: {x.tugas}
            </span>
            {x.baru < x.lama ? (
              <span className="shrink-0 tabular-nums text-ink-2">
                <s aria-label={`dari ${x.lama} menit`}>{x.lama}</s> <b className="font-semibold text-ink">jadi {x.baru} menit</b>
              </span>
            ) : (
              <span className="shrink-0 tabular-nums text-ink-2">Tetap {x.baru} menit</span>
            )}
          </li>
        ))}
        {p.ditunda.map((x) => (
          <li key={x.no} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-3.5 py-2.5">
            <span className="min-w-0 font-medium">
              Sesi {x.no}: {x.tugas}
            </span>
            <span className="shrink-0 font-semibold text-amber-900">Ditunda</span>
          </li>
        ))}
      </ul>
      {error && (
        <Alert tone="red" role="alert" className="mt-3">
          {error}
        </Alert>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={onPakai} disabled={pending} aria-busy={pending || undefined} className={btn("primary", "md")}>
          {pending && <Spinner />}
          {pending ? "Menyimpan jadwal…" : semuaDitunda ? "Tunda sisanya" : "Pakai jadwal baru"}
        </button>
        <button type="button" onClick={onTolak} disabled={pending} className={btn("ghost", "md")}>
          Pakai jadwal lama
        </button>
      </div>
    </section>
  );
}

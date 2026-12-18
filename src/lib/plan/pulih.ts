// Penyesuaian jadwal saat malam tidak berjalan sesuai rencana (terlambat mulai, sesi molor, sering ditahan).
// Aturan tetap, tanpa AI. Jam berhenti tidak pernah digeser: yang berubah hanya panjang sesi dan
// sesi mana yang ditunda. Hasilnya diperiksa lagi oleh checkRencana di server sebelum disimpan.

import { MIN_BREAK_MIN } from "../fatigue";
import { fromMin, idTime } from "../time";
import type { Rencana } from "./schema";
import { sisaMs, type Langkah, type TimerState } from "./timer";

/** Sesi tidak dipendekkan di bawah ini. Sesi yang memang lebih pendek dibiarkan. */
export const SESI_MIN_MENIT = 15;

type SesiLangkah = Extract<Langkah, { jenis: "sesi" }>;

export type Penyesuaian = {
  /** Tanda unik untuk keadaan ini. Dipakai supaya penawaran yang ditolak tidak muncul lagi. */
  tanda: string;
  /** Urutan langkah baru (lengkap, termasuk langkah yang sudah lewat). */
  langkahBaru: Langkah[];
  /** Semua sesi yang tetap dijalankan, dengan panjang lama dan baru. */
  tetap: { no: number; tugas: string; lama: number; baru: number }[];
  dipendekkan: { no: number; tugas: string; lama: number; baru: number }[];
  ditunda: { no: number; tugas: string }[];
  /** Sesi yang tetap, dengan jam mulai baru. Untuk diperiksa server. */
  rencana: Rencana;
  /** Menit (di garis waktu) sisa rencana selesai, sebelum dan sesudah disesuaikan. */
  selesaiLama: number;
  selesaiBaru: number;
};

/**
 * Hitung tawaran penyesuaian. Null jika sisa rencana masih muat, atau sesi sedang berjalan
 * (tawaran muncul di batas sesi supaya tidak memotong sesi yang sedang dikerjakan).
 *
 * @param L langkah yang berlaku sekarang
 * @param nowMin jam sekarang dalam menit di garis waktu (lihat onTimeline)
 * @param stopMin jam berhenti dalam menit di garis waktu yang sama
 */
export function hitungPenyesuaian(s: TimerState, L: Langkah[], now: number, nowMin: number, stopMin: number): Penyesuaian | null {
  if (s.status === "selesai") return null;
  const aktif = L[s.i];
  if (!aktif) return null;

  let k: number;
  let t0: number;
  if (aktif.jenis === "sesi") {
    if (s.status !== "siap") return null;
    k = s.i;
    t0 = nowMin;
  } else {
    k = s.i + 1;
    t0 = nowMin + Math.ceil(sisaMs(s, now) / 60_000);
  }

  const sisa: { l: SesiLangkah; jeda: number }[] = [];
  for (let x = k; x < L.length; x++) {
    const l = L[x];
    if (l.jenis !== "sesi") continue;
    const sebelum = L[x - 1];
    sisa.push({ l, jeda: sebelum?.jenis === "jeda" ? sebelum.menit : MIN_BREAK_MIN });
  }
  if (sisa.length === 0) return null;

  const total = (xs: typeof sisa, menit: (l: SesiLangkah) => number) =>
    xs.reduce((a, x, j) => a + menit(x.l) + (j > 0 ? x.jeda : 0), 0);
  const lantai = (l: SesiLangkah) => Math.min(l.menit, SESI_MIN_MENIT);

  const selesaiLama = t0 + total(sisa, (l) => l.menit);
  if (selesaiLama <= stopMin) return null;

  const tersedia = stopMin - t0;

  // 1. Tunda sesi dari belakang (urutan rencana sudah dari tenggat terdekat) sampai versi terpendeknya muat.
  const tetap = [...sisa];
  const ditunda: SesiLangkah[] = [];
  while (tetap.length && total(tetap, lantai) > tersedia) ditunda.unshift(tetap.pop()!.l);

  // 2. Pendekkan sesi yang tersisa secara proporsional, dibulatkan ke bawah ke 5 menit.
  const jedaTotal = tetap.reduce((a, x, j) => a + (j > 0 ? x.jeda : 0), 0);
  const target = tersedia - jedaTotal;
  const asal = tetap.reduce((a, x) => a + x.l.menit, 0);
  const menit = new Map<number, number>();
  if (asal <= target) {
    for (const x of tetap) menit.set(x.l.no, x.l.menit);
  } else {
    const f = target / asal;
    for (const x of tetap) menit.set(x.l.no, Math.max(lantai(x.l), Math.floor((x.l.menit * f) / 5) * 5));
    // Pembulatan bisa masih kelebihan: kurangi sesi terpanjang yang masih di atas lantainya.
    let lebih = [...menit.values()].reduce((a, b) => a + b, 0) - target;
    while (lebih > 0) {
      const calon = tetap
        .filter((x) => menit.get(x.l.no)! > lantai(x.l))
        .sort((a, b) => menit.get(b.l.no)! - menit.get(a.l.no)!)[0];
      if (!calon) break;
      const kurang = Math.min(lebih, menit.get(calon.l.no)! - lantai(calon.l));
      menit.set(calon.l.no, menit.get(calon.l.no)! - kurang);
      lebih -= kurang;
    }
  }

  // 3. Susun langkah baru dan jam mulainya.
  const langkahBaru: Langkah[] = L.slice(0, k);
  const sesiBaru: Rencana["sesi"] = [];
  let t = t0;
  tetap.forEach((x, j) => {
    if (j > 0) {
      langkahBaru.push({ jenis: "jeda", menit: x.jeda });
      t += x.jeda;
    }
    const m = menit.get(x.l.no)!;
    const mulai = fromMin(t);
    langkahBaru.push({ ...x.l, menit: m, mulai });
    const catatan = m < x.l.menit ? ` Dipendekkan dari ${x.l.menit} menit supaya selesai sebelum jam berhenti.` : "";
    sesiBaru.push({ tugas: x.l.tugas, mulai, durasi_menit: m, alasan: (x.l.alasan.slice(0, 240 - catatan.length) + catatan).trim() });
    t += m;
  });

  const daftarTetap = tetap.map((x) => ({ no: x.l.no, tugas: x.l.tugas, lama: x.l.menit, baru: menit.get(x.l.no)! }));
  const dipendekkan = daftarTetap.filter((x) => x.baru < x.lama);

  return {
    tanda: `${k}|${tetap.map((x) => x.l.no).join(",")}|${ditunda.map((l) => l.no).join(",")}`,
    langkahBaru,
    tetap: daftarTetap,
    dipendekkan,
    ditunda: ditunda.map((l) => ({ no: l.no, tugas: l.tugas })),
    rencana: {
      sesi: sesiBaru,
      ditunda: ditunda.map((l) => ({ tugas: l.tugas, alasan: `Waktunya tidak cukup sebelum jam berhenti ${idTime(fromMin(stopMin))}.` })),
      pesan: "Jadwal disesuaikan karena sisa rencana tidak muat sebelum jam berhenti.",
    },
    selesaiLama,
    selesaiBaru: tetap.length ? t : t0,
  };
}

/** Pakai penyesuaian pada status timer. Jika semua sesi ditunda, malam ini selesai. */
export function terapkanPenyesuaian(s: TimerState, p: Penyesuaian, now: number): TimerState {
  const L = p.langkahBaru;
  const next: TimerState = {
    ...s,
    revisi: L,
    ditundaUlang: [...new Set([...(s.ditundaUlang ?? []), ...p.ditunda.map((d) => d.no)])],
    disesuaikanPada: now,
    tolakPenyesuaian: undefined,
  };
  if (s.i >= L.length) return { ...next, i: L.length, status: "selesai", sisaMs: 0, akhirPada: null, segmenMulai: null };
  // Sesi aktif belum dimulai: panjangnya ikut yang baru.
  if (L[s.i].jenis === "sesi" && s.status === "siap") return { ...next, sisaMs: L[s.i].menit * 60_000 };
  return next;
}

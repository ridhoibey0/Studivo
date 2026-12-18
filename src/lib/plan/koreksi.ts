import type { SesiAktual } from "./timer";
import { cocokTugas, dekatkanEstimasi, type TugasDaftar } from "./tugas";

// Koreksi perkiraan durasi dari waktu fokus yang tercatat timer. Hanya tugas yang sudah selesai
// dihitung, supaya tugas yang masih berjalan tidak membuat rasio terlihat lebih kecil.
// Ini saran, bukan perubahan otomatis: pengguna menekan "Sesuaikan" di langkah cek daftar.

export const MIN_TUGAS_KOREKSI = 3;
const AMBANG = 0.15;

export type Koreksi = {
  /** Waktu fokus dibagi perkiraan, dibulatkan 1 desimal, dibatasi 0,5 sampai 2. */
  rasio: number;
  /** Jumlah tugas selesai yang dihitung. */
  jumlah: number;
  perkiraan: number;
  aktual: number;
};

const namaDasar = (s: string) => s.replace(/\s*\(lanjutan\)$/, "");

export type TugasSelesai = {
  judul: string;
  estimasiMenit: number;
  /** Tanggal tugas dicatat dan diselesaikan (YYYY-MM-DD). Sesi di luar rentang ini milik tugas lain bernama sama. */
  dari: string;
  sampai: string;
};

/**
 * Rasio waktu fokus terhadap perkiraan untuk tugas yang sudah selesai, atau null kalau datanya
 * kurang dari 3 tugas atau selisihnya kurang dari 15% (perkiraanmu sudah pas).
 */
export function hitungKoreksi(selesai: TugasSelesai[], malam: { tanggal: string; sesi: SesiAktual[] }[]): Koreksi | null {
  let perkiraan = 0;
  let aktual = 0;
  let jumlah = 0;
  for (const t of selesai) {
    const fokus = malam
      .filter((m) => m.tanggal >= t.dari && m.tanggal <= t.sampai)
      .flatMap((m) => m.sesi)
      .filter((s) => s.menitFokus > 0 && cocokTugas(namaDasar(s.tugas), t.judul))
      .reduce((a, s) => a + s.menitFokus, 0);
    if (fokus === 0) continue;
    perkiraan += t.estimasiMenit;
    aktual += fokus;
    jumlah++;
  }
  if (jumlah < MIN_TUGAS_KOREKSI || perkiraan === 0) return null;
  const mentah = aktual / perkiraan;
  if (Math.abs(mentah - 1) < AMBANG) return null;
  const rasio = Math.round(Math.min(2, Math.max(0.5, mentah)) * 10) / 10;
  return { rasio, jumlah, perkiraan, aktual };
}

/** Terapkan rasio ke perkiraan, dibulatkan ke pilihan durasi. */
export function terapkanKoreksi<T extends TugasDaftar>(daftar: T[], rasio: number): T[] {
  return daftar.map((t) => ({ ...t, estimasiMenit: dekatkanEstimasi(t.estimasiMenit * rasio) }));
}

/** "1,4×" */
export const labelRasio = (r: number) => `${String(r).replace(".", ",")}×`;

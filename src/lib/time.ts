// Utilitas jam dan tanggal. Semua jam dalam format "HH:MM" 24 jam,
// dihitung di zona waktu pengguna (default WIB).

export const DEFAULT_TZ = "Asia/Jakarta";
export const TZ_COOKIE = "studivo_tz";

export function safeTimeZone(tz: string | undefined | null): string {
  if (!tz) return DEFAULT_TZ;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz;
  } catch {
    return DEFAULT_TZ;
  }
}

/** Tanggal lokal YYYY-MM-DD. */
export function localDate(tz: string, d = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** Jam lokal HH:MM. */
export function localTime(tz: string, d = new Date()): string {
  const s = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
  return s === "24:00" ? "00:00" : s;
}

export function addDays(ymd: string, n: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

/** 0 = Minggu … 6 = Sabtu untuk tanggal YYYY-MM-DD. */
export function weekday(ymd: string): number {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** "Jumat, 11 Des" */
export function formatTanggal(ymd: string, withDay = true): string {
  const [, m, d] = ymd.split("-").map(Number);
  const base = `${d} ${BULAN[m - 1]}`;
  return withDay ? `${HARI[weekday(ymd)]}, ${base}` : base;
}

/**
 * Daftar tanggal untuk prompt AI, supaya AI tidak menghitung sendiri "Jumat depan" itu tanggal berapa:
 * "hari ini = 2026-12-12 (Sabtu, 12 Des); besok = 2026-12-13 (Minggu, 13 Des); Senin = ...".
 */
export function daftarTanggal(hariIni: string, hari = 15): string {
  return Array.from({ length: hari }, (_, i) => {
    const t = addDays(hariIni, i);
    const nama = i === 0 ? "hari ini" : i === 1 ? "besok" : i === 2 ? "lusa" : HARI[weekday(t)];
    return `${nama} = ${t} (${formatTanggal(t)})`;
  }).join("; ");
}

export const TIME_RE =/^([01]\d|2[0-3]):[0-5]\d$/;

export function toMin(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

/** Menit (boleh ≥ 1440) ke "HH:MM". */
export function fromMin(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** "21:30" → "21.30" (penulisan jam Indonesia). */
export function idTime(hhmm: string): string {
  return hhmm.replace(":", ".");
}

/**
 * Ubah jam menjadi menit yang berurutan mulai dari `anchorMin` (biasanya jam sekarang).
 * Jam yang lebih kecil dari anchor dianggap sudah lewat tengah malam (+1440).
 * Toleransi 30 menit ke belakang supaya sesi yang baru saja dimulai tidak lompat ke besok.
 */
export function onTimeline(hhmm: string, anchorMin: number): number {
  const t = toMin(hhmm);
  return t >= anchorMin - 30 ? t : t + 1440;
}

export function roundUpTo(min: number, step: number): number {
  return Math.ceil(min / step) * step;
}

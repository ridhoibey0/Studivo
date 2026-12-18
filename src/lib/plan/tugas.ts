import { z } from "zod";
import { TIME_RE, addDays, formatTanggal, idTime, toMin } from "@/lib/time";
import { bacaTugas, labelHari, type TugasTerbaca } from "./parse";
import type { Rencana } from "./schema";

// Daftar tugas yang dicek pengguna sebelum jadwal disusun.
// Tenggat disimpan sebagai tanggal + jam pasti, bukan "besok", supaya tetap benar
// kalau tugasnya dibawa ke malam berikutnya.

const TANGGAL_RE = /^\d{4}-\d{2}-\d{2}$/;
export const MAKS_TUGAS = 12;
export const ESTIMASI_PILIHAN = [15, 30, 45, 60, 90, 120, 150, 180, 240] as const;

/** Bulatkan perkiraan ke pilihan terdekat di daftar (15 menit sampai 4 jam). */
export function dekatkanEstimasi(m: number): number {
  return ESTIMASI_PILIHAN.reduce<number>((a, b) => (Math.abs(b - m) < Math.abs(a - m) ? b : a), ESTIMASI_PILIHAN[0]);
}

export const TugasDaftarSchema = z.object({
  judul: z
    .string()
    .trim()
    .min(2, "Nama tugas minimal 2 karakter.")
    .max(80, "Nama tugas maksimal 80 karakter.")
    // Teks ini masuk ke prompt sebagai data; buang karakter yang bisa menutup tag.
    .transform((s) => s.replace(/[<>\n\r]/g, " ").replace(/\s+/g, " ")),
  tenggat: z.object({ tanggal: z.string().regex(TANGGAL_RE), jam: z.string().regex(TIME_RE) }).nullable(),
  estimasiMenit: z.number().int().min(5).max(300),
  dahulukan: z.boolean(),
});

export type TugasDaftar = z.infer<typeof TugasDaftarSchema>;

export const DaftarTugasSchema = z
  .array(TugasDaftarSchema)
  .min(1, "Tambahkan minimal satu tugas.")
  .max(MAKS_TUGAS, `Daftar maksimal ${MAKS_TUGAS} tugas untuk satu malam.`);

/** Selisih hari kalender dari `dari` ke `ke` (YYYY-MM-DD). */
export function selisihHari(dari: string, ke: string): number {
  return Math.round((Date.parse(`${ke}T00:00:00Z`) - Date.parse(`${dari}T00:00:00Z`)) / 86_400_000);
}

export function dariCerita(cerita: string, hariIni: string, jamSekarang: string): TugasDaftar[] {
  return bacaTugas(cerita, hariIni, toMin(jamSekarang)).map((t) => ({
    judul: t.judul.replace(/…$/, ""),
    tenggat: t.tenggatTanggal && t.tenggatJam ? { tanggal: t.tenggatTanggal, jam: t.tenggatJam } : null,
    estimasiMenit: t.estimasiMenit,
    dahulukan: false,
  }));
}

/** Menit dari sekarang ke tenggat. Negatif kalau sudah lewat, null kalau tidak ada tenggat. */
export function menitKeTenggat(t: Pick<TugasDaftar, "tenggat">, hariIni: string, nowMin: number): number | null {
  if (!t.tenggat) return null;
  return selisihHari(hariIni, t.tenggat.tanggal) * 1440 + toMin(t.tenggat.jam) - nowMin;
}

/** "besok 08.00", "hari ini 23.59", "Senin, 15 Des 23.59". */
export function labelTenggat(t: Pick<TugasDaftar, "tenggat">, hariIni: string): string {
  if (!t.tenggat) return "tanpa tenggat";
  const selisih = selisihHari(hariIni, t.tenggat.tanggal);
  const hari = selisih < 0 ? "kemarin" : labelHari(selisih, t.tenggat.tanggal);
  return `${hari} ${idTime(t.tenggat.jam)}`;
}

/** Bentuk yang dipakai rencana cadangan. */
export function keTerbaca(daftar: TugasDaftar[], hariIni: string, nowMin: number): TugasTerbaca[] {
  return daftar.map((t) => ({
    judul: t.judul,
    menitKeTenggat: menitKeTenggat(t, hariIni, nowMin),
    tenggatLabel: t.tenggat ? `tenggat ${labelTenggat(t, hariIni)}` : "belum ada tenggat",
    estimasiMenit: t.estimasiMenit,
    tenggatTanggal: t.tenggat?.tanggal ?? null,
    tenggatJam: t.tenggat?.jam ?? null,
    dahulukan: t.dahulukan,
  }));
}

/** Tugas yang didahulukan pengguna dulu, lalu tenggat terdekat, lalu yang tanpa tenggat. */
export function urutkanTugas<T extends { dahulukan?: boolean; menitKeTenggat: number | null }>(xs: T[]): T[] {
  return [...xs].sort(
    (a, b) =>
      Number(!!b.dahulukan) - Number(!!a.dahulukan) || (a.menitKeTenggat ?? Infinity) - (b.menitKeTenggat ?? Infinity),
  );
}

/** Teks daftar untuk disimpan sebagai cerita tugas bila pengguna tidak menulis cerita sendiri. */
export function ceritaDariDaftar(daftar: TugasDaftar[], hariIni: string): string {
  return daftar
    .map((t) => `${t.judul}${t.tenggat ? `, tenggat ${labelTenggat(t, hariIni)}` : ""}, sekitar ${t.estimasiMenit} menit.`)
    .join(" ");
}

/** Baris-baris daftar tugas untuk prompt AI. Teks pengguna tetap diperlakukan sebagai data. */
export function daftarUntukPrompt(daftar: TugasDaftar[], hariIni: string): string {
  return daftar
    .map(
      (t, i) =>
        `${i + 1}. ${t.judul} | tenggat: ${
          t.tenggat ? `${t.tenggat.tanggal} ${t.tenggat.jam} (${labelTenggat(t, hariIni)})` : "tidak ada"
        } | perkiraan total: ${t.estimasiMenit} menit | didahulukan: ${t.dahulukan ? "ya" : "tidak"}`,
    )
    .join("\n");
}

const kata = (s: string) =>
  s
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/[^a-z0-9à-ÿ\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3);

/** Apakah nama sesi/tugas dari rencana merujuk ke tugas di daftar. */
export function cocokTugas(nama: string, judul: string): boolean {
  const a = kata(nama).join(" ");
  const b = kata(judul).join(" ");
  if (!a || !b) return false;
  if (a.startsWith(b) || b.startsWith(a)) return true;
  const ka = new Set(kata(nama));
  const kb = kata(judul);
  const sama = kb.filter((w) => ka.has(w)).length;
  return sama / Math.min(ka.size, kb.length) >= 0.6;
}

/**
 * Pengaman "tidak ada tugas yang hilang": tugas di daftar yang tidak muncul di sesi
 * maupun di daftar ditunda dimasukkan ke ditunda, dengan alasan yang jujur.
 */
export function lengkapiTugas(rencana: Rencana, daftar: TugasDaftar[]): { rencana: Rencana; ditambahkan: number } {
  const nama = [...rencana.sesi.map((s) => s.tugas), ...rencana.ditunda.map((d) => d.tugas)];
  const hilang = daftar.filter((t) => !nama.some((n) => cocokTugas(n, t.judul)));
  if (!hilang.length) return { rencana, ditambahkan: 0 };
  return {
    rencana: {
      ...rencana,
      ditunda: [
        ...rencana.ditunda,
        ...hilang.map((t) => ({ tugas: t.judul, alasan: "Tidak masuk jadwal malam ini, jadi dicatat di sini supaya tidak hilang." })),
      ],
    },
    ditambahkan: hilang.length,
  };
}

/** Pilihan tanggal tenggat di form: hari ini sampai 14 hari ke depan. */
export function pilihanTanggal(hariIni: string): { nilai: string; label: string }[] {
  return Array.from({ length: 15 }, (_, i) => {
    const tgl = addDays(hariIni, i);
    const relatif = labelHari(i, tgl);
    return { nilai: tgl, label: i <= 2 ? `${relatif.replace(/^./, (c) => c.toUpperCase())} (${formatTanggal(tgl)})` : relatif };
  });
}

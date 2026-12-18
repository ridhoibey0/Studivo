import { z } from "zod";
import { idTime } from "@/lib/time";
import type { Rencana } from "./schema";

// AI tidak menyusun jadwal. Jadwal dihitung jadwalkan() dengan aturan tetap, lalu AI hanya
// menulis ulang alasan tiap sesi dan ringkasan malam ini. Teks dari AI diperiksa per butir:
// butir yang menyebut angka di luar fakta jadwal, atau menyinggung hal medis, diganti
// alasan dari aturan. Jam, durasi, dan urutan tidak pernah berubah.

const teks = z.string().trim().min(1).max(240);

export const PenjelasanSchema = z.object({
  alasan_sesi: z.array(teks),
  alasan_ditunda: z.array(teks),
  pesan: teks,
});

export type KonteksPenjelas = {
  jamSekarang: string;
  jamBerhenti: string;
  batasSesi: number;
  jedaMenit: number;
};

/** Baris fakta per sesi dan per tugas ditunda, untuk prompt dan untuk memeriksa angka. */
export function faktaJadwal(r: Rencana) {
  return {
    sesi: r.sesi.map((s, i) => `S${i + 1} | ${s.tugas} | mulai ${idTime(s.mulai)} | ${s.durasi_menit} menit | fakta: ${s.alasan}`),
    ditunda: r.ditunda.map((d, i) => `T${i + 1} | ${d.tugas} | fakta: ${d.alasan}`),
  };
}

const angka = (s: string) => (s.match(/\d+/g) ?? []).map(Number);

export const MEDIS =/\b(diagnos\w*|medis|dokter|obat|insomnia|depresi|kafein|kopi|suplemen|penyakit|sakit)\b/i;

/** Teks AI boleh dipakai bila semua angkanya ada di fakta, dan tidak menyinggung hal medis. */
export function aman(teksAI: string, fakta: string): boolean {
  if (MEDIS.test(teksAI)) return false;
  const boleh = new Set(angka(fakta));
  return angka(teksAI).every((n) => boleh.has(n));
}

export type HasilPenjelasan = {
  rencana: Rencana;
  /** Berapa butir alasan yang memakai teks AI. */
  dariAI: number;
  /** Berapa butir yang ditolak dan kembali ke alasan dari aturan. */
  ditolak: number;
};

/**
 * Gabungkan penjelasan AI ke jadwal. Null bila bentuknya salah atau jumlah butirnya tidak sama,
 * supaya alasan tidak tertukar antar sesi.
 */
export function gabungPenjelasan(jadwal: Rencana, raw: unknown, ctx: KonteksPenjelas): HasilPenjelasan | null {
  const p = PenjelasanSchema.safeParse(raw);
  if (!p.success) return null;
  const { alasan_sesi, alasan_ditunda, pesan } = p.data;
  if (alasan_sesi.length !== jadwal.sesi.length || alasan_ditunda.length !== jadwal.ditunda.length) return null;

  const umum = `${ctx.jamSekarang} ${ctx.jamBerhenti} ${ctx.batasSesi} ${ctx.jedaMenit} 24`;
  const fakta = faktaJadwal(jadwal);
  let dariAI = 0;
  let ditolak = 0;
  const pilih = (ai: string, aturan: string, f: string) => {
    if (aman(ai, `${f} ${umum}`)) {
      dariAI++;
      return ai;
    }
    ditolak++;
    return aturan;
  };

  const sesi = jadwal.sesi.map((s, i) => ({ ...s, alasan: pilih(alasan_sesi[i], s.alasan, fakta.sesi[i]) }));
  const ditunda = jadwal.ditunda.map((d, i) => ({ ...d, alasan: pilih(alasan_ditunda[i], d.alasan, fakta.ditunda[i]) }));
  const semuaFakta = [...fakta.sesi, ...fakta.ditunda].join(" ");
  const pesanAman = aman(pesan, `${semuaFakta} ${umum}`);

  return {
    rencana: { sesi, ditunda, pesan: pesanAman ? pesan : jadwal.pesan },
    dariAI: dariAI + (pesanAman ? 1 : 0),
    ditolak: ditolak + (pesanAman ? 0 : 1),
  };
}

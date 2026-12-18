import { z } from "zod";
import { TIME_RE } from "@/lib/time";
import type { TugasDaftar } from "./tugas";

// Bentuk balasan yang diminta dari AI (PRD bagian "Cara kerja AI").
// Dipakai juga untuk rencana cadangan dan rencana yang diedit pengguna.

const teks = (max: number) => z.string().trim().min(1, "Tidak boleh kosong.").max(max);

export const SesiSchema = z.object({
  tugas: teks(120),
  mulai: z.string().regex(TIME_RE, "Jam harus ditulis HH:MM."),
  durasi_menit: z.number().int(),
  alasan: teks(240),
});

export const DitundaSchema = z.object({
  tugas: teks(160),
  alasan: teks(240),
});

export const RencanaSchema = z.object({
  sesi: z.array(SesiSchema).max(24),
  ditunda: z.array(DitundaSchema).max(24),
  pesan: z.string().trim().max(240),
});

export type Sesi = z.infer<typeof SesiSchema>;
export type Ditunda = z.infer<typeof DitundaSchema>;
export type Rencana = z.infer<typeof RencanaSchema>;

export type SumberRencana = "ai" | "cadangan";

/** Draf yang dikirim ke klien setelah disusun, sebelum disimpan. */
export type DrafRencana = {
  rencana: Rencana;
  sumber: SumberRencana;
  /** Alasan memakai rencana cadangan, untuk ditampilkan ke pengguna. */
  alasanCadangan?: string;
  jamBerhenti: string;
  jamSekarang: string;
  modeCukup: boolean;
  ceritaTugas: string;
  batasSesi: number;
  /** Daftar tugas yang dicek pengguna sebelum jadwal disusun. */
  tugas: TugasDaftar[];
  /** Alasan umpan balik yang dipakai menyesuaikan rencana ini. */
  dariUmpan: string | null;
};

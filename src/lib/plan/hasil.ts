import { z } from "zod";
import { TIME_RE } from "../time";
import { DitundaSchema, RencanaSchema, SesiSchema, type Ditunda, type Rencana, type Sesi } from "./schema";
import { TugasDaftarSchema, type TugasDaftar } from "./tugas";

// Bentuk kolom `plans.hasil` (JSON). Dibaca lewat Zod supaya data lama/rusak tidak membuat halaman error.

const HasilSchema = z.object({
  rencana: RencanaSchema,
  alasanCadangan: z.string().nullable().optional(),
  jamSekarang: z.string().regex(TIME_RE),
  diubah: z.boolean().optional(),
  /** Daftar tugas yang dicek pengguna sebelum jadwal disusun. Rencana lama tidak punya. */
  tugas: z.array(TugasDaftarSchema).optional(),
  /** Penyesuaian dari umpan balik malam sebelumnya yang dipakai rencana ini. */
  dariUmpan: z.string().max(40).nullable().optional(),
  /** Penyesuaian jadwal saat timer berjalan. Rencana awal tidak diubah. */
  penyesuaian: z
    .array(z.object({ pada: z.string().regex(TIME_RE), sesi: z.array(SesiSchema), ditunda: z.array(DitundaSchema) }))
    .optional(),
});

export type PenyesuaianTersimpan = { pada: string; sesi: Sesi[]; ditunda: Ditunda[] };

export type HasilTersimpan = {
  rencana: Rencana;
  alasanCadangan: string | null;
  jamSekarang: string;
  diubah: boolean;
  penyesuaian: PenyesuaianTersimpan[];
  tugas: TugasDaftar[] | null;
  dariUmpan: string | null;
};

export function bacaHasil(json: unknown): HasilTersimpan | null {
  const r = HasilSchema.safeParse(json);
  if (!r.success) return null;
  return {
    rencana: r.data.rencana,
    alasanCadangan: r.data.alasanCadangan ?? null,
    jamSekarang: r.data.jamSekarang,
    diubah: r.data.diubah ?? false,
    penyesuaian: r.data.penyesuaian ?? [],
    tugas: r.data.tugas ?? null,
    dariUmpan: r.data.dariUmpan ?? null,
  };
}

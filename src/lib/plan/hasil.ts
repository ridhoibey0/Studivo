import { z } from "zod";
import { TIME_RE } from "../time";
import { DitundaSchema, RencanaSchema, SesiSchema, type Ditunda, type Rencana, type Sesi } from "./schema";

// Bentuk kolom `plans.hasil` (JSON). Dibaca lewat Zod supaya data lama/rusak tidak membuat halaman error.

const HasilSchema = z.object({
  rencana: RencanaSchema,
  alasanCadangan: z.string().nullable().optional(),
  jamSekarang: z.string().regex(TIME_RE),
  diubah: z.boolean().optional(),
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
  };
}

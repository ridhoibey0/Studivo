"use server";

import { z } from "zod";
import { CEPAT, jawabCepat, jawabTanpaAI, pesanMedis, type Jawaban, type KonteksAsisten } from "@/lib/chat/asisten";
import { tanyaAsisten } from "@/lib/chat/ai";
import {
  catatChatRequest,
  countChatRequestsSince,
  getCheckinOn,
  getLatestPlanFor,
  getNow,
  getTimeZone,
  getToday,
  getTugasSaya,
} from "@/lib/dal";
import { bacaHasil } from "@/lib/plan/hasil";
import { localTime } from "@/lib/time";

const BATAS_PER_JAM = 20;

const KirimSchema = z.object({
  cepat: z.enum(CEPAT).optional(),
  pesan: z.string().trim().max(500, "Pesan maksimal 500 karakter.").optional(),
  riwayat: z
    .array(z.object({ peran: z.enum(["kamu", "asisten"]), teks: z.string().max(900) }))
    .max(20)
    .transform((r) => r.slice(-6)),
});

export type HasilKirim = { ok: true; jawaban: Jawaban; sumber: "ai" | "aturan" } | { ok: false; error: string };

async function konteks(): Promise<KonteksAsisten> {
  const [hariIni, tz, now] = await Promise.all([getToday(), getTimeZone(), getNow()]);
  const [tugas, checkin] = await Promise.all([getTugasSaya(), getCheckinOn(hariIni)]);
  const plan = checkin ? await getLatestPlanFor(checkin.id) : null;
  const h = plan ? bacaHasil(plan.hasil) : null;
  return {
    hariIni,
    jamSekarang: localTime(tz, now),
    // Hanya judul, tenggat, dan sisa waktu. Tidak ada nama, email, atau angka check-in.
    tugas: tugas
      .filter((t) => t.status === "aktif")
      .slice(0, 25)
      .map((t) => ({ judul: t.judul, tanggal: t.tenggatTanggal, jam: t.tenggatJam, sisaMenit: t.sisaMenit })),
    adaCheckin: !!checkin,
    malamIni:
      plan && h
        ? {
            jamBerhenti: plan.jamBerhenti,
            sesi: h.rencana.sesi.map((s) => ({ mulai: s.mulai, durasi: s.durasi_menit, tugas: s.tugas })),
            ditunda: h.rencana.ditunda.map((d) => d.tugas),
          }
        : null,
  };
}

export async function kirimPesan(input: z.input<typeof KirimSchema>): Promise<HasilKirim> {
  const parsed = KirimSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { cepat, pesan, riwayat } = parsed.data;
  const k = await konteks();

  // Tombol cepat dijawab dari data, tanpa AI.
  if (cepat) return { ok: true, jawaban: jawabCepat(cepat, k), sumber: "aturan" };
  if (!pesan) return { ok: false, error: "Tulis pesanmu dulu." };
  const medis = pesanMedis(pesan);
  if (medis) return { ok: true, jawaban: medis, sumber: "aturan" };

  const sejamLalu = new Date(Date.now() - 60 * 60 * 1000);
  if ((await countChatRequestsSince(sejamLalu)) >= BATAS_PER_JAM) {
    return { ok: true, jawaban: jawabTanpaAI(pesan, k, `Batas ${BATAS_PER_JAM} pesan AI per jam sudah tercapai.`), sumber: "aturan" };
  }
  await catatChatRequest();
  const hasil = await tanyaAsisten(k, riwayat, pesan);
  if (typeof hasil === "string") return { ok: true, jawaban: jawabTanpaAI(pesan, k, hasil), sumber: "aturan" };
  return { ok: true, jawaban: hasil, sumber: "ai" };
}

"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getBaselineInputs, getToday, whereUser } from "@/lib/dal";
import { REACTION, baselineFrom, median, scoreFatigue, slowdownPct } from "@/lib/fatigue";

const CheckinSchema = z.object({
  jamTidur: z.number().min(0).max(14).multipleOf(0.5),
  stres: z.number().int().min(1).max(5),
  jamLayar: z.number().min(0).max(18).multipleOf(0.5),
  // Waktu reaksi manusia di bawah ±80 ms hampir pasti tebakan; di atas 3 detik berarti tidak memperhatikan.
  // Array kosong = tes reaksi dilewati.
  percobaanMs: z.union([z.array(z.number().int().min(80).max(3000)).length(REACTION.trials), z.array(z.number()).length(0)]),
});

export type CheckinInput = z.infer<typeof CheckinSchema>;

export async function simpanCheckin(input: CheckinInput): Promise<{ error: string } | undefined> {
  const parsed = CheckinSchema.safeParse(input);
  if (!parsed.success) return { error: "Data check-in tidak lengkap. Ulangi tes reaksi lalu coba lagi." };
  const d = parsed.data;

  const tanggal = await getToday();
  // Semua angka dihitung ulang di server dari data mentah.
  const dilewati = d.percobaanMs.length === 0;
  const med = dilewati ? null : median(d.percobaanMs);
  const baseline = baselineFrom(await getBaselineInputs(tanggal));
  const hasil = scoreFatigue({
    sleepHours: d.jamTidur,
    stress: d.stres as 1 | 2 | 3 | 4 | 5,
    reactionSlowdownPct: slowdownPct(med, baseline),
    reactionSkipped: dilewati,
  });

  const data = {
    jamTidur: d.jamTidur,
    stres: d.stres,
    jamLayar: d.jamLayar,
    medianReaksiMs: med,
    jumlahLambat: d.percobaanMs.filter((t) => t >= REACTION.slowMs).length,
    percobaanMs: d.percobaanMs,
    baselineMs: baseline,
    poin: hasil.points,
    tingkatLelah: hasil.level,
    alasan: hasil.reason,
    dataContoh: false,
  };

  try {
    const { userId } = await whereUser();
    await prisma.checkin.upsert({
      where: { userId_tanggal: { userId, tanggal } },
      create: { ...data, userId, tanggal },
      update: data,
    });
  } catch (err) {
    console.error("[checkin] gagal menyimpan", err);
    return { error: "Check-in belum tersimpan karena gangguan server. Hasil tesmu masih ada; coba kirim lagi." };
  }
  redirect("/checkin");
}

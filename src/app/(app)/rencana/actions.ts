"use server";

import { z } from "zod";
import { prisma } from "@/lib/db";
import { countPlanRequestsSince, getCheckinOn, getTimeZone, getToday, oldestPlanRequestSince, whereUser } from "@/lib/dal";
import { SESSION_LIMIT_MIN } from "@/lib/fatigue";
import { susunRencana } from "@/lib/plan/generate";
import { RencanaSchema, type DrafRencana } from "@/lib/plan/schema";
import { checkRencana } from "@/lib/plan/validate";
import { TIME_RE, idTime, localTime } from "@/lib/time";

const BATAS_PER_JAM = 10;

const SusunSchema = z.object({
  cerita: z.string().trim().min(10, "Ceritakan tugasmu minimal 10 karakter.").max(1000, "Maksimal 1000 karakter."),
  jamBerhenti: z.string().regex(TIME_RE, "Pilih jam berhenti."),
  modeCukup: z.boolean(),
});

export type SusunResult = { ok: true; draf: DrafRencana } | { ok: false; error: string; field?: "cerita" | "jamBerhenti" };

export async function susunAction(input: z.input<typeof SusunSchema>): Promise<SusunResult> {
  const parsed = SusunSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: issue.message, field: issue.path[0] as "cerita" | "jamBerhenti" };
  }

  const today = await getToday();
  const checkin = await getCheckinOn(today);
  if (!checkin) return { ok: false, error: "Check-in hari ini dulu, supaya rencana mengikuti kondisimu." };

  // Batas 10 permintaan per jam per pengguna, untuk menjaga kuota API.
  const sejamLalu = new Date(Date.now() - 60 * 60 * 1000);
  if ((await countPlanRequestsSince(sejamLalu)) >= BATAS_PER_JAM) {
    const tertua = await oldestPlanRequestSince(sejamLalu);
    const bisaLagi = new Date((tertua?.createdAt ?? new Date()).getTime() + 60 * 60 * 1000);
    return {
      ok: false,
      error: `Batas ${BATAS_PER_JAM} rencana per jam sudah tercapai. Coba lagi pukul ${idTime(localTime(await getTimeZone(), bisaLagi))}.`,
    };
  }
  const { userId } = await whereUser();
  await prisma.planRequest.create({ data: { userId } });

  const jamSekarang = localTime(await getTimeZone());
  const draf = await susunRencana({
    cerita: parsed.data.cerita,
    hariIni: today,
    jamSekarang,
    jamBerhenti: parsed.data.jamBerhenti,
    level: checkin.tingkatLelah,
    modeCukup: parsed.data.modeCukup,
  });
  return { ok: true, draf };
}

const SimpanSchema = z.object({
  rencana: RencanaSchema,
  sumber: z.enum(["ai", "cadangan"]),
  alasanCadangan: z.string().max(300).optional(),
  jamBerhenti: z.string().regex(TIME_RE),
  jamSekarang: z.string().regex(TIME_RE),
  modeCukup: z.boolean(),
  ceritaTugas: z.string().trim().min(1).max(1000),
  diubah: z.boolean(),
});

export type SimpanResult = { ok: true } | { ok: false; error: string };

export async function simpanAction(input: z.input<typeof SimpanSchema>): Promise<SimpanResult> {
  const parsed = SimpanSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Rencana tidak lengkap. Susun ulang lalu coba lagi." };
  const d = parsed.data;

  const checkin = await getCheckinOn(await getToday());
  if (!checkin) return { ok: false, error: "Check-in hari ini tidak ditemukan." };

  // Rencana yang sudah diedit pengguna diperiksa lagi dengan aturan yang sama.
  const cek = checkRencana(d.rencana, {
    batasSesi: SESSION_LIMIT_MIN[checkin.tingkatLelah],
    jamSekarang: d.jamSekarang,
    jamBerhenti: d.jamBerhenti,
  });
  if (!cek.ok) return { ok: false, error: cek.masalah[0] };

  const { userId } = await whereUser();
  await prisma.plan.create({
    data: {
      userId,
      checkinId: checkin.id,
      jamBerhenti: d.jamBerhenti,
      modeCukup: d.modeCukup,
      ceritaTugas: d.ceritaTugas,
      sumber: d.sumber,
      hasil: {
        rencana: cek.rencana,
        alasanCadangan: d.alasanCadangan ?? null,
        jamSekarang: d.jamSekarang,
        diubah: d.diubah,
      },
    },
  });
  return { ok: true };
}

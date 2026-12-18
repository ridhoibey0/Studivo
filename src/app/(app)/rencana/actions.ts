"use server";

import { z } from "zod";
import { AIError, panggilJSON } from "@/lib/ai/gemini";
import { prisma } from "@/lib/db";
import {
  catatChatRequest,
  countChatRequestsSince,
  countPlanRequestsSince,
  getCheckinOn,
  getRencanaMalamSebelumnya,
  getTugasSaya,
  getTimeZone,
  getToday,
  oldestPlanRequestSince,
  whereUser,
} from "@/lib/dal";
import { SESSION_LIMIT_MIN } from "@/lib/fatigue";
import { susunRencana } from "@/lib/plan/generate";
import { RencanaSchema, type DrafRencana } from "@/lib/plan/schema";
import { sinkronDariDaftar } from "@/lib/plan/tersimpan";
import { SYSTEM_BACA, bacaHasilAI, promptBaca } from "@/lib/plan/baca-ai";
import { DaftarTugasSchema, ceritaDariDaftar, dariCerita, type TugasDaftar } from "@/lib/plan/tugas";
import { ALASAN_NILAI, penyesuaianDariUmpan } from "@/lib/plan/umpan";
import { checkRencana } from "@/lib/plan/validate";
import { TIME_RE, addDays, idTime, localTime } from "@/lib/time";

const BATAS_PER_JAM = 10;

const SusunSchema = z.object({
  cerita: z.string().trim().max(1000, "Ceritamu maksimal 1000 karakter."),
  jamBerhenti: z.string().regex(TIME_RE, "Pilih jam berhenti."),
  modeCukup: z.boolean(),
  tugas: DaftarTugasSchema,
  /** Pakai penyesuaian dari umpan balik malam sebelumnya. Server menghitung ulang penyesuaiannya. */
  pakaiAdaptasi: z.boolean(),
});

export type SusunResult =
  | { ok: true; draf: DrafRencana }
  | { ok: false; error: string; field?: "cerita" | "jamBerhenti" | "tugas" };

export async function susunAction(input: z.input<typeof SusunSchema>): Promise<SusunResult> {
  const parsed = SusunSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: issue.message, field: issue.path[0] as "cerita" | "jamBerhenti" | "tugas" };
  }

  const today = await getToday();
  const checkin = await getCheckinOn(today);
  if (!checkin) return { ok: false, error: "Isi check-in hari ini dulu. Panjang sesi dan jeda dihitung dari hasilnya." };

  // Tenggat di daftar harus masuk akal: paling jauh 60 hari ke depan.
  const batasTanggal = addDays(today, 60);
  if (parsed.data.tugas.some((t) => t.tenggat && (t.tenggat.tanggal < addDays(today, -7) || t.tenggat.tanggal > batasTanggal)))
    return { ok: false, error: "Ada tenggat di luar jangkauan. Pilih tanggal antara 7 hari lalu dan 60 hari ke depan.", field: "tugas" };

  // Batas 10 permintaan per jam per pengguna, untuk menjaga kuota API.
  const sejamLalu = new Date(Date.now() - 60 * 60 * 1000);
  if ((await countPlanRequestsSince(sejamLalu)) >= BATAS_PER_JAM) {
    const tertua = await oldestPlanRequestSince(sejamLalu);
    const bisaLagi = new Date((tertua?.createdAt ?? new Date()).getTime() + 60 * 60 * 1000);
    return {
      ok: false,
      error: `Kamu sudah menyusun ${BATAS_PER_JAM} rencana dalam satu jam terakhir. Coba lagi pukul ${idTime(localTime(await getTimeZone(), bisaLagi))}.`,
    };
  }
  const { userId } = await whereUser();
  await prisma.planRequest.create({ data: { userId } });

  let adaptasi = null;
  if (parsed.data.pakaiAdaptasi) {
    const lalu = await getRencanaMalamSebelumnya(today, addDays(today, -3));
    adaptasi = penyesuaianDariUmpan(lalu?.feedback ?? null, checkin.tingkatLelah);
  }

  const jamSekarang = localTime(await getTimeZone());
  const draf = await susunRencana({
    cerita: parsed.data.cerita || ceritaDariDaftar(parsed.data.tugas, today),
    hariIni: today,
    jamSekarang,
    jamBerhenti: parsed.data.jamBerhenti,
    level: checkin.tingkatLelah,
    modeCukup: parsed.data.modeCukup,
    daftar: parsed.data.tugas,
    adaptasi,
  });
  return { ok: true, draf };
}

const BATAS_BACA_PER_JAM = 30;
const BacaSchema = z.object({ cerita: z.string().trim().min(3, "Ceritamu terlalu pendek. Tulis minimal 3 karakter.").max(1000, "Ceritamu maksimal 1000 karakter.") });

export type BacaResult =
  | { ok: true; tugas: TugasDaftar[]; sumber: "ai" | "aturan"; catatan: string | null }
  | { ok: false; error: string };

/**
 * Langkah "Lanjut: cek daftar tugas": AI membaca cerita jadi daftar tugas.
 * Kalau AI tidak tersedia, gagal, atau tidak menemukan tugas, pembaca aturan dipakai.
 * Yang dikirim hanya cerita tugas, jam sekarang, dan daftar tanggal.
 */
export async function bacaCeritaAction(input: z.input<typeof BacaSchema>): Promise<BacaResult> {
  const parsed = BacaSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { cerita } = parsed.data;
  const [hariIni, tz] = await Promise.all([getToday(), getTimeZone()]);
  const jamSekarang = localTime(tz);
  const dariAturan = dariCerita(cerita, hariIni, jamSekarang);
  const aturan = (catatan: string): BacaResult => ({ ok: true, tugas: dariAturan, sumber: "aturan", catatan });

  // Kuota AI ringan dipakai bersama asisten chat.
  if ((await countChatRequestsSince(new Date(Date.now() - 60 * 60 * 1000))) >= BATAS_BACA_PER_JAM) {
    return aturan("Batas pemakaian AI per jam sudah tercapai, jadi ceritamu dibaca dengan aturan sederhana. Cek lagi nama dan tenggatnya.");
  }
  await catatChatRequest();
  try {
    const tugas = await panggilJSON(
      [
        { role: "system", content: SYSTEM_BACA },
        { role: "user", content: promptBaca(cerita, hariIni, jamSekarang) },
      ],
      (raw) => bacaHasilAI(raw, cerita, hariIni, dariAturan),
      { maxTokens: 400, timeoutMs: 30000, label: "baca-tugas" },
    );
    return { ok: true, tugas, sumber: "ai", catatan: null };
  } catch (err) {
    const sebab = err instanceof AIError ? err.message : "AI tidak bisa membaca ceritamu kali ini.";
    return aturan(`${sebab} Ceritamu dibaca dengan aturan sederhana, jadi cek lagi nama dan tenggatnya.`);
  }
}

const SimpanSchema = z.object({
  rencana: RencanaSchema,
  sumber: z.enum(["ai", "cadangan"]),
  alasanCadangan: z.string().max(300).optional(),
  jamBerhenti: z.string().regex(TIME_RE),
  jamSekarang: z.string().regex(TIME_RE),
  modeCukup: z.boolean(),
  ceritaTugas: z.string().trim().min(1).max(2000),
  diubah: z.boolean(),
  tugas: DaftarTugasSchema.optional(),
  dariUmpan: z.enum(ALASAN_NILAI).nullable().optional(),
});

export type SimpanResult = { ok: true } | { ok: false; error: string };

export async function simpanAction(input: z.input<typeof SimpanSchema>): Promise<SimpanResult> {
  const parsed = SimpanSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Rencana belum lengkap. Susun ulang, lalu simpan lagi." };
  const d = parsed.data;

  const checkin = await getCheckinOn(await getToday());
  if (!checkin) return { ok: false, error: "Check-in hari ini belum ada. Isi check-in dulu, lalu susun ulang rencananya." };

  // Rencana yang sudah diedit pengguna diperiksa lagi dengan aturan yang sama.
  const cek = checkRencana(d.rencana, {
    batasSesi: SESSION_LIMIT_MIN[checkin.tingkatLelah],
    jamSekarang: d.jamSekarang,
    jamBerhenti: d.jamBerhenti,
  });
  if (!cek.ok) return { ok: false, error: cek.masalah[0] };

  const { userId } = await whereUser();
  // Tugas di daftar disimpan lintas malam supaya muncul di Kalender dan bisa dibawa ke malam berikutnya.
  const sinkron = d.tugas ? sinkronDariDaftar(d.tugas, await getTugasSaya(), checkin.tanggal) : { ubah: [], buat: [] };
  await prisma.$transaction([
    ...sinkron.ubah.map((u) => prisma.tugas.update({ where: { id: u.id, userId }, data: u.data })),
    prisma.tugas.createMany({ data: sinkron.buat.map((b) => ({ ...b, userId })) }),
  ]);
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
        ...(d.tugas ? { tugas: d.tugas } : {}),
        dariUmpan: d.dariUmpan ?? null,
      },
    },
  });
  return { ok: true };
}

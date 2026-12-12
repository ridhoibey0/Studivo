"use server";

import { z } from "zod";
import { prisma } from "@/lib/db";
import { getNow, getOwnPlan, getTimeZone, whereUser } from "@/lib/dal";
import { SESSION_LIMIT_MIN } from "@/lib/fatigue";
import { DaftarSesiSchema } from "@/lib/pola-sesi";
import { bacaHasil } from "@/lib/plan/hasil";
import { DitundaSchema, SesiSchema } from "@/lib/plan/schema";
import { checkRencana } from "@/lib/plan/validate";
import { localTime } from "@/lib/time";

const Schema = z.object({
  planId: z.string().min(1).max(40),
  membantu: z.boolean({ error: "Pilih membantu atau tidak membantu." }),
  catatan: z.string().trim().max(280, "Catatan maksimal 280 karakter.").optional(),
  sesiSelesai: z.number().int().min(0).max(50),
});

export type UmpanBalikResult = { ok: true } | { ok: false; error: string };

/** Simpan (atau ubah) umpan balik untuk satu rencana milik pengguna yang login. */
export async function kirimUmpanBalik(input: z.input<typeof Schema>): Promise<UmpanBalikResult> {
  const parsed = Schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const d = parsed.data;

  // Rencana orang lain tidak akan ditemukan, karena query difilter user_id lewat whereUser.
  const plan = await getOwnPlan(d.planId);
  if (!plan) return { ok: false, error: "Rencana tidak ditemukan." };

  const sesiTotal = bacaHasil(plan.hasil)?.rencana.sesi.length ?? 0;
  const data = {
    membantu: d.membantu,
    catatan: d.catatan ? d.catatan : null,
    sesiSelesai: Math.min(d.sesiSelesai, sesiTotal),
    sesiTotal,
  };
  const { userId } = await whereUser();
  await prisma.feedback.upsert({
    where: { planId: plan.id },
    create: { ...data, userId, planId: plan.id },
    update: data,
  });
  return { ok: true };
}

const RekapSchema = z.object({
  planId: z.string().min(1).max(40),
  fokusMenit: z.number().int().min(0).max(1440),
  sesiTuntas: z.number().int().min(0).max(50),
  jedaDiambil: z.number().int().min(0).max(50),
  kaliDitahan: z.number().int().min(0).max(500),
  kaliTinggalTab: z.number().int().min(0).max(500),
  jedaDitambah: z.number().int().min(0).max(240).optional(),
  kegiatanJeda: z
    .record(
      z.enum(["mata", "napas", "regang", "air", "jalan"]),
      z.object({
        disarankan: z.number().int().min(0).max(100),
        dilakukan: z.number().int().min(0).max(100),
        membantu: z.number().int().min(0).max(100).optional(),
        kurang: z.number().int().min(0).max(100).optional(),
      }),
    )
    .optional(),
  sesi: DaftarSesiSchema.optional(),
});

/** Simpan rekap timer (menit fokus, tab ditinggal, dsb.) saat malam selesai. Dipanggil ulang = diperbarui. */
export async function simpanRekap(input: z.input<typeof RekapSchema>): Promise<UmpanBalikResult> {
  const parsed = RekapSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Rekap tidak valid." };
  const d = parsed.data;

  const plan = await getOwnPlan(d.planId);
  if (!plan) return { ok: false, error: "Rencana tidak ditemukan." };
  const sesi = bacaHasil(plan.hasil)?.rencana.sesi ?? [];
  const totalMenit = sesi.reduce((a, s) => a + s.durasi_menit, 0);

  const data = {
    fokusMenit: Math.min(d.fokusMenit, totalMenit),
    sesiTuntas: Math.min(d.sesiTuntas, sesi.length),
    sesiTotal: sesi.length,
    jedaDiambil: Math.min(d.jedaDiambil, Math.max(0, sesi.length - 1)),
    kaliDitahan: d.kaliDitahan,
    kaliTinggalTab: d.kaliTinggalTab,
    jedaDitambah: d.jedaDitambah ?? 0,
    ...(d.kegiatanJeda
      ? {
          kegiatanJeda: Object.fromEntries(
            Object.entries(d.kegiatanJeda).map(([k, v]) => {
              const dilakukan = Math.min(v.dilakukan, v.disarankan);
              const membantu = Math.min(v.membantu ?? 0, dilakukan);
              return [k, { disarankan: v.disarankan, dilakukan, membantu, kurang: Math.min(v.kurang ?? 0, dilakukan - membantu) }];
            }),
          ),
        }
      : {}),
    // Catatan per sesi hanya untuk sesi yang memang ada di rencana ini.
    ...(d.sesi ? { sesi: d.sesi.filter((x) => x.no <= sesi.length).map((x) => ({ ...x, menitFokus: Math.min(x.menitFokus, totalMenit) })) } : {}),
  };
  const { userId } = await whereUser();
  await prisma.rekapSesi.upsert({
    where: { planId: plan.id },
    create: { ...data, userId, planId: plan.id },
    update: data,
  });
  return { ok: true };
}
const PenyesuaianSchema = z.object({
  planId: z.string().min(1).max(40),
  sesi: z.array(SesiSchema).max(24),
  ditunda: z.array(DitundaSchema).max(24),
});

/**
 * Simpan jadwal sisa yang sudah disesuaikan. Diperiksa lagi dengan aturan yang sama seperti rencana awal:
 * batas panjang sesi, tidak bertabrakan, jeda minimal, dan selesai sebelum jam berhenti yang sama.
 * Rencana awal tetap tersimpan; penyesuaian ditambahkan sebagai riwayat.
 */
export async function simpanPenyesuaian(input: z.input<typeof PenyesuaianSchema>): Promise<UmpanBalikResult> {
  const parsed = PenyesuaianSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Jadwal baru tidak valid." };
  const d = parsed.data;

  const plan = await getOwnPlan(d.planId);
  const hasil = plan ? bacaHasil(plan.hasil) : null;
  if (!plan || !hasil) return { ok: false, error: "Rencana tidak ditemukan." };

  // Hanya tugas yang memang ada di rencana ini.
  const tugasAsli = new Set(hasil.rencana.sesi.map((x) => x.tugas));
  if (![...d.sesi, ...d.ditunda].every((x) => tugasAsli.has(x.tugas))) return { ok: false, error: "Jadwal baru berisi tugas yang tidak ada di rencana." };

  const level = plan.checkin?.tingkatLelah ?? "tinggi";
  const [tz, now] = await Promise.all([getTimeZone(), getNow()]);
  const jamSekarang = localTime(tz, now);
  const cek = checkRencana(
    { sesi: d.sesi, ditunda: d.ditunda, pesan: "" },
    { batasSesi: SESSION_LIMIT_MIN[level], jamSekarang, jamBerhenti: plan.jamBerhenti },
  );
  if (!cek.ok) return { ok: false, error: `Jadwal baru tidak lolos pemeriksaan: ${cek.masalah[0]}` };

  const lama = (plan.hasil ?? {}) as Record<string, unknown>;
  const riwayat = hasil.penyesuaian;
  await prisma.plan.update({
    where: { id: plan.id },
    data: {
      hasil: {
        ...lama,
        penyesuaian: [...riwayat, { pada: jamSekarang, sesi: cek.rencana.sesi, ditunda: d.ditunda }].slice(-10),
      },
    },
  });
  return { ok: true };
}

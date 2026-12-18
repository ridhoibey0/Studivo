"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getNow, getToday, whereUser } from "@/lib/dal";
import { ESTIMASI_PILIHAN, TugasDaftarSchema } from "@/lib/plan/tugas";
import { TIME_RE, addDays } from "@/lib/time";

export type TambahState = { ok?: boolean; error?: string; field?: "judul" | "tanggal" | "estimasi" } | undefined;

const TambahSchema = z.object({
  judul: TugasDaftarSchema.shape.judul,
  tanggal: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tenggat tidak terbaca. Pilih ulang tanggalnya.")]),
  jam: z.union([z.literal(""), z.string().regex(TIME_RE, "Jam tenggat tidak terbaca. Isi ulang jamnya.")]),
  estimasi: z.coerce.number().int().refine((n) => (ESTIMASI_PILIHAN as readonly number[]).includes(n), "Pilih perkiraan durasi dari daftar."),
});

/** Tambah tugas dari Kalender. Tugas ini ditawarkan di halaman rencana saat tenggatnya mendekat. */
export async function tambahTugas(_: TambahState, form: FormData): Promise<TambahState> {
  const parsed = TambahSchema.safeParse({
    judul: form.get("judul") ?? "",
    tanggal: form.get("tanggal") ?? "",
    jam: form.get("jam") ?? "",
    estimasi: form.get("estimasi"),
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { error: issue.message, field: issue.path[0] as "judul" | "tanggal" | "estimasi" };
  }
  return simpanTugasBaru(parsed.data);
}

/** Tambah tugas yang diusulkan asisten chat, setelah pengguna menekan Tambahkan. */
export async function tambahTugasDariChat(input: { judul: string; tanggal: string | null; jam: string | null; estimasiMenit: number }): Promise<TambahState> {
  const parsed = TambahSchema.safeParse({
    judul: input.judul,
    tanggal: input.tanggal ?? "",
    jam: input.jam ?? "",
    estimasi: input.estimasiMenit,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  return simpanTugasBaru(parsed.data);
}

async function simpanTugasBaru(d: z.infer<typeof TambahSchema>): Promise<TambahState> {
  const today = await getToday();
  if (d.tanggal && (d.tanggal < today || d.tanggal > addDays(today, 120))) {
    return { error: "Pilih tenggat antara hari ini dan 120 hari ke depan.", field: "tanggal" };
  }
  const { userId } = await whereUser();
  await prisma.tugas.create({
    data: {
      userId,
      judul: d.judul,
      tenggatTanggal: d.tanggal || null,
      tenggatJam: d.tanggal ? d.jam || "23:59" : null,
      estimasiMenit: d.estimasi,
      sisaMenit: d.estimasi,
    },
  });
  revalidatePath("/kalender");
  return { ok: true };
}

const IdSchema = z.string().min(1).max(40);

export type AksiResult = { ok: true } | { ok: false; error: string };

/** Tandai tugas selesai, atau aktifkan lagi. Hanya tugas milik pengguna yang login. */
export async function ubahStatusTugas(id: string, selesai: boolean): Promise<AksiResult> {
  if (!IdSchema.safeParse(id).success) return { ok: false, error: "Tugas ini sudah tidak ada. Muat ulang halaman." };
  const n = await prisma.tugas.updateMany({
    where: await whereUser({ id }),
    data: selesai ? { status: "selesai", selesaiPada: await getNow() } : { status: "aktif", selesaiPada: null },
  });
  if (n.count === 0) return { ok: false, error: "Tugas ini sudah tidak ada. Muat ulang halaman." };
  revalidatePath("/kalender");
  return { ok: true };
}

/** Hapus tugas dari daftar. Rencana yang sudah tersimpan tidak berubah. */
export async function hapusTugas(id: string): Promise<AksiResult> {
  if (!IdSchema.safeParse(id).success) return { ok: false, error: "Tugas ini sudah tidak ada. Muat ulang halaman." };
  const n = await prisma.tugas.deleteMany({ where: await whereUser({ id }) });
  if (n.count === 0) return { ok: false, error: "Tugas ini sudah tidak ada. Muat ulang halaman." };
  revalidatePath("/kalender");
  return { ok: true };
}

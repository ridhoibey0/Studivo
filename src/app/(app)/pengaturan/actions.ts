"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser, hapusRiwayatJedaSaya } from "@/lib/dal";
import { TARGET_TIDUR_PILIHAN } from "@/lib/fatigue";
import { TIME_RE } from "@/lib/time";
import { deleteSession } from "@/lib/session";

export type HapusState = { error?: string } | undefined;

/** Hapus akun beserta semua check-in, rencana, dan log permintaan (cascade di database). */
export async function hapusSemuaData(_: HapusState, form: FormData): Promise<HapusState> {
  const user = await getCurrentUser();
  if (user.isDemo) return { error: "Akun demo dipakai bersama, jadi datanya tidak bisa dihapus dari sini." };
  if (form.get("konfirmasi") !== "HAPUS") return { error: "Ketik HAPUS untuk mengonfirmasi." };

  await prisma.user.delete({ where: { id: user.id } });
  await deleteSession();
  redirect("/?dihapus=1");
}

export type JamTidurState = { error?: string; ok?: boolean } | undefined;

/** Simpan jam bangun dan target tidur. Jam berhenti di rencana dihitung mundur dari sini. */
export async function simpanJamTidur(_: JamTidurState, form: FormData): Promise<JamTidurState> {
  const user = await getCurrentUser();
  const parsed = z
    .object({
      jamBangun: z.string().regex(TIME_RE),
      targetTidurMenit: z.coerce.number().int().refine((n) => (TARGET_TIDUR_PILIHAN as readonly number[]).includes(n)),
    })
    .safeParse({ jamBangun: form.get("jamBangun"), targetTidurMenit: form.get("targetTidurMenit") });
  if (!parsed.success) return { error: "Pilih jam bangun dan lama tidur dari daftar." };

  await prisma.user.update({ where: { id: user.id }, data: parsed.data });
  revalidatePath("/rencana");
  revalidatePath("/dashboard");
  return { ok: true };
}

export type RiwayatJedaState = { ok?: boolean; error?: string } | undefined;

/** Hapus riwayat kegiatan jeda saja. Saran jeda kembali memakai kondisi check-in tanpa riwayat. */
export async function hapusRiwayatJeda(): Promise<RiwayatJedaState> {
  const user = await getCurrentUser();
  if (user.isDemo) return { error: "Akun demo dipakai bersama, jadi riwayatnya tidak bisa dihapus dari sini." };
  await hapusRiwayatJedaSaya();
  revalidatePath("/dashboard");
  revalidatePath("/pengaturan");
  return { ok: true };
}

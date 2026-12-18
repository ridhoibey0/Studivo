"use server";

import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { siapkanAkunDemo } from "@/lib/demo";
import { createSession, deleteSession } from "@/lib/session";
import { TZ_COOKIE, localDate, safeTimeZone } from "@/lib/time";

export type AuthState = {
  error?: string;
  fieldErrors?: Partial<Record<"nama" | "email" | "password", string>>;
  values?: { nama?: string; email?: string };
} | undefined;

const email = z.string().trim().toLowerCase().email("Format email belum benar.").max(120);

const DaftarSchema = z.object({
  nama: z.string().trim().min(1, "Isi nama panggilanmu.").max(60, "Nama maksimal 60 karakter."),
  email,
  password: z.string().min(8, "Password minimal 8 karakter.").max(72, "Password maksimal 72 karakter."),
});

const MasukSchema = z.object({
  email,
  password: z.string().min(1, "Isi password."),
});

function fieldErrors(err: z.ZodError) {
  const out: Record<string, string> = {};
  for (const i of err.issues) out[String(i.path[0])] ??= i.message;
  return out;
}

function tujuanAman(next: FormDataEntryValue | null) {
  const s = typeof next === "string" ? next : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : "/dashboard";
}

export async function daftar(_: AuthState, form: FormData): Promise<AuthState> {
  const raw = { nama: form.get("nama"), email: form.get("email"), password: form.get("password") };
  const values = { nama: String(raw.nama ?? ""), email: String(raw.email ?? "") };
  const parsed = DaftarSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };

  const ada = await prisma.user.findUnique({ where: { email: parsed.data.email }, select: { id: true } });
  if (ada) return { fieldErrors: { email: "Email ini sudah terdaftar. Masuk lewat tab Masuk." }, values };

  const user = await prisma.user.create({
    data: {
      nama: parsed.data.nama,
      email: parsed.data.email,
      passwordHash: await bcrypt.hash(parsed.data.password, 12),
    },
  });
  await createSession({ userId: user.id, isDemo: false });
  redirect("/dashboard");
}

export async function masuk(_: AuthState, form: FormData): Promise<AuthState> {
  const values = { email: String(form.get("email") ?? "") };
  const parsed = MasukSchema.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  // Pesan sama untuk email tidak ada dan password salah, supaya tidak membocorkan email terdaftar.
  const cocok = user && !user.isDemo && (await bcrypt.compare(parsed.data.password, user.passwordHash));
  if (!user || !cocok) return { error: "Email atau password salah. Cek lagi, lalu coba masuk.", values };

  await createSession({ userId: user.id, isDemo: false });
  redirect(tujuanAman(form.get("next")));
}

export async function masukDemo(): Promise<AuthState> {
  const tz = safeTimeZone((await cookies()).get(TZ_COOKIE)?.value);
  const user = await siapkanAkunDemo(localDate(tz));
  await createSession({ userId: user.id, isDemo: true });
  redirect("/dashboard");
}

export async function keluar() {
  await deleteSession();
  redirect("/");
}

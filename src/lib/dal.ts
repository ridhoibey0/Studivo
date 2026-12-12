import "server-only";
import { cache } from "react";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "./db";
import { SESSION_COOKIE, decrypt } from "./session";
import { TZ_COOKIE, localDate, safeTimeZone } from "./time";

// Data Access Layer. Semua query data milik pengguna lewat file ini.
// Database tidak punya Row Level Security, jadi filter user_id dipasang
// di SATU tempat: `whereUser()`. Query lain tidak boleh menulis userId sendiri.

export const getSession = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return decrypt(token);
});

/** Wajib login. Jika tidak, arahkan ke /masuk. */
export const requireSession = cache(async () => {
  const session = await getSession();
  if (!session) redirect("/masuk");
  return session;
});

/** Satu-satunya fungsi pembantu untuk filter data per pengguna. */
export async function whereUser<T extends object>(where?: T): Promise<T & { userId: string }> {
  const { userId } = await requireSession();
  return { ...(where ?? ({} as T)), userId };
}

export const getTimeZone = cache(async () => safeTimeZone((await cookies()).get(TZ_COOKIE)?.value));

/**
 * Waktu sekarang untuk render server. `io()` menandai bahwa nilai ini harus dihitung saat request,
 * bukan saat prerender (wajib di Cache Components, termasuk setelah cookies() dibaca).
 */
export const getNow = cache(async () => {
  await io();
  return new Date();
});

export const getToday = cache(async () => localDate(await getTimeZone(), await getNow()));

export const getCurrentUser = cache(async () => {
  const { userId } = await requireSession();
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, nama: true, email: true, isDemo: true, createdAt: true, jamBangun: true, targetTidurMenit: true },
  });
  if (!user) redirect("/keluar");
  return user;
});

export async function getCheckinOn(tanggal: string) {
  return prisma.checkin.findFirst({ where: await whereUser({ tanggal }) });
}

/** Median reaksi dari 3 check-in pertama (berdasarkan tanggal), tidak termasuk tanggal `kecuali`. */
export async function getBaselineInputs(kecuali: string) {
  const rows = await prisma.checkin.findMany({
    // Check-in yang melewati tes reaksi tidak ikut membentuk reaksi biasa.
    where: await whereUser({ tanggal: { not: kecuali }, medianReaksiMs: { not: null } }),
    orderBy: { tanggal: "asc" },
    take: 3,
    select: { medianReaksiMs: true },
  });
  return rows.map((r) => r.medianReaksiMs as number);
}

export async function countCheckins() {
  return prisma.checkin.count({ where: await whereUser() });
}

export async function getRecentCheckins(sejak: string) {
  return prisma.checkin.findMany({
    where: await whereUser({ tanggal: { gte: sejak } }),
    orderBy: { tanggal: "asc" },
  });
}

export async function getLatestPlanFor(checkinId: string) {
  return prisma.plan.findFirst({
    where: await whereUser({ checkinId }),
    orderBy: { createdAt: "desc" },
    include: { feedback: true, rekap: true },
  });
}

/** Rencana milik pengguna yang sedang login. Null jika id milik orang lain. */
export async function getOwnPlan(id: string) {
  return prisma.plan.findFirst({
    where: await whereUser({ id }),
    include: { feedback: true, rekap: true, checkin: { select: { tingkatLelah: true } } },
  });
}

/** Umpan balik untuk rencana dari check-in sejak tanggal tertentu (YYYY-MM-DD). */
export async function getFeedbackSince(sejak: string) {
  return prisma.feedback.findMany({
    where: await whereUser({ plan: { checkin: { tanggal: { gte: sejak } } } }),
    orderBy: { createdAt: "desc" },
    select: { membantu: true, catatan: true, sesiSelesai: true, sesiTotal: true, dataContoh: true, createdAt: true },
  });
}

export async function countPlanRequestsSince(since: Date) {
  return prisma.planRequest.count({ where: await whereUser({ createdAt: { gte: since } }) });
}

export async function oldestPlanRequestSince(since: Date) {
  return prisma.planRequest.findFirst({
    where: await whereUser({ createdAt: { gte: since } }),
    orderBy: { createdAt: "asc" },
    select: { createdAt: true },
  });
}

/** Jumlah data milik pengguna, untuk halaman pengaturan. */
export async function getDataCounts() {
  const where = await whereUser();
  const [checkin, rencana, umpanBalik] = await Promise.all([
    prisma.checkin.count({ where }),
    prisma.plan.count({ where }),
    prisma.feedback.count({ where }),
  ]);
  return { checkin, rencana, umpanBalik };
}
/** Rekap timer untuk rencana dari check-in sejak tanggal tertentu (YYYY-MM-DD). */
export async function getRekapSince(sejak: string) {
  return prisma.rekapSesi.findMany({
    where: await whereUser({ plan: { checkin: { tanggal: { gte: sejak } } } }),
    select: {
      fokusMenit: true,
      sesiTuntas: true,
      sesiTotal: true,
      jedaDiambil: true,
      kaliTinggalTab: true,
      kegiatanJeda: true,
      jedaDitambah: true,
      sesi: true,
      dataContoh: true,
      plan: { select: { checkin: { select: { tanggal: true } } } },
    },
  });
}
/** Semua check-in milik pengguna beserta rencana, rekap timer, dan umpan baliknya. Untuk unduhan CSV. */
export async function getExportRows() {
  return prisma.checkin.findMany({
    where: await whereUser(),
    orderBy: { tanggal: "asc" },
    include: {
      plans: {
        orderBy: { createdAt: "desc" },
        take: 1,
        include: { feedback: true, rekap: true },
      },
    },
  });
}

/** Catatan kegiatan jeda dari rencana lain sejak tanggal tertentu, untuk mengurutkan saran jeda. */
export async function getRiwayatJeda(sejak: string, kecualiPlanId: string) {
  const rows = await prisma.rekapSesi.findMany({
    where: await whereUser({ planId: { not: kecualiPlanId }, plan: { checkin: { tanggal: { gte: sejak } } } }),
    select: { kegiatanJeda: true },
  });
  return rows.map((r) => r.kegiatanJeda);
}

/** Hapus riwayat kegiatan jeda (disarankan, dilakukan, dinilai) di semua rekap milik pengguna. */
export async function hapusRiwayatJedaSaya() {
  const { count } = await prisma.rekapSesi.updateMany({
    where: await whereUser({ kegiatanJeda: { not: Prisma.DbNull } }),
    data: { kegiatanJeda: Prisma.DbNull },
  });
  return count;
}

export async function countRiwayatJeda() {
  return prisma.rekapSesi.count({ where: await whereUser({ kegiatanJeda: { not: Prisma.DbNull } }) });
}

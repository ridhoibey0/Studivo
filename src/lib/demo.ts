import "server-only";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "./db";
import { baselineFrom, median, REACTION, scoreFatigue, SESSION_LIMIT_MIN, slowdownPct } from "./fatigue";
import { addDays, fromMin } from "./time";

// Akun demo untuk pengunjung yang ingin mencoba tanpa daftar. Datanya data contoh (dataContoh = true) dan diberi label di layar.
// Setiap kali masuk demo, 7 hari sebelum hari ini diisi ulang supaya dashboard selalu terisi.
// Check-in hari ini dibiarkan kosong supaya pengunjung bisa mencoba alurnya sendiri.

export const DEMO_EMAIL = "demo@studivo.app";

const CONTOH = [
  { tidur: 7.5, stres: 2, layar: 6, median: 340 },
  { tidur: 7, stres: 2, layar: 7, median: 352 },
  { tidur: 6.5, stres: 3, layar: 8, median: 336 },
  { tidur: 5, stres: 4, layar: 9.5, median: 396 },
  { tidur: 6, stres: 3, layar: 7, median: 358 },
  { tidur: 4.5, stres: 4, layar: 10, median: 412 },
  { tidur: 7, stres: 3, layar: 6.5, median: 347 },
];

/** Umpan balik contoh untuk beberapa hari (indeks ke CONTOH). */
const CONTOH_UMPAN = [
  { hari: 1, membantu: true, selesai: 3, tab: 1, catatan: null },
  { hari: 3, membantu: false, selesai: 1, tab: 5, catatan: "Sesi pertama terlalu pendek untuk laporan." },
  { hari: 4, membantu: true, selesai: 2, tab: 2, catatan: null },
  { hari: 5, membantu: true, selesai: 2, tab: 3, catatan: "Mode cukup bikin aku tidur lebih cepat." },
  { hari: 6, membantu: true, selesai: 3, tab: 1, catatan: null },
];
const TUGAS_CONTOH = ["Kuis Statistika", "Laporan praktikum Kimia", "Rangkuman Sejarah bab 4"];

/** Menit terlambat mulai dari jadwal, per hari contoh. Dua malam dimulai jauh lebih larut. */
const TELAT_CONTOH: Record<number, number> = { 1: 0, 3: 85, 4: 10, 5: 70, 6: 5 };
/** Sesi tuntas selesai lebih cepat dari rencana sekian menit (sesi ke-1, ke-2, ke-3). */
const LEBIH_CEPAT = [6, 3, 8];

/** Catatan per sesi contoh, bentuknya sama dengan SesiAktual dari timer. */
function sesiContoh(hari: number, batas: number, jumlah: number, selesai: number) {
  const awal = 19 * 60 + 30;
  const telat = TELAT_CONTOH[hari] ?? 0;
  return Array.from({ length: jumlah }, (_, j) => {
    const rencanaMulai = fromMin(awal + j * (batas + 10));
    const mulai = awal + telat + j * (batas + 10);
    if (j < selesai) {
      return { no: j + 1, tugas: TUGAS_CONTOH[j], rencanaMulai, mulaiAktual: fromMin(mulai), menitRencana: batas, menitDisesuaikan: null, menitFokus: batas - LEBIH_CEPAT[j], status: "selesai" };
    }
    // Sesi pertama yang tidak tuntas: dimulai lalu dihentikan pada malam yang terlambat, selain itu dilewati.
    const dihentikan = j === selesai && telat >= 60;
    return {
      no: j + 1,
      tugas: TUGAS_CONTOH[j],
      rencanaMulai,
      mulaiAktual: dihentikan ? fromMin(mulai) : null,
      menitRencana: batas,
      menitDisesuaikan: null,
      menitFokus: dihentikan ? Math.round(batas / 3) : 0,
      status: dihentikan ? "dihentikan" : "dilewati",
    };
  });
}

function rencanaContoh(batas: number, jumlah: number) {
  const mulai = 19 * 60 + 30;
  return {
    rencana: {
      sesi: Array.from({ length: jumlah }, (_, i) => ({
        tugas: TUGAS_CONTOH[i],
        mulai: fromMin(mulai + i * (batas + 10)),
        durasi_menit: batas,
        alasan: i === 0 ? "Tenggat paling dekat." : "Dikerjakan setelah tugas yang lebih mendesak.",
      })),
      ditunda: [],
      pesan: "Data contoh: rencana malam ini.",
    },
    alasanCadangan: null,
    jamSekarang: "19:20",
    diubah: false,
  };
}

function percobaan(med: number, seed: number): number[] {
  const offsets = [-34, -18, -9, -3, 4, 12, 27, 96];
  return offsets.map((o, i) => med + o + ((seed * 7 + i * 13) % 9) - 4);
}

export async function siapkanAkunDemo(hariIni: string) {
  const user =
    (await prisma.user.findUnique({ where: { email: DEMO_EMAIL } })) ??
    (await prisma.user.create({
      data: {
        email: DEMO_EMAIL,
        nama: "Rani (demo)",
        isDemo: true,
        // Bangun 06.30, tidur 7,5 jam: jam berhenti 22.30.
        jamBangun: "06:30",
        targetTidurMenit: 450,
        // Password acak yang tidak pernah dipakai: akun demo hanya lewat tombol.
        passwordHash: await bcrypt.hash(randomBytes(24).toString("hex"), 10),
      },
    }));

  // Sudah terisi untuk hari ini? Lewati, supaya dua pengunjung yang masuk bersamaan tidak saling menimpa.
  const sudahAda = await prisma.checkin.count({
    where: { userId: user.id, dataContoh: true, tanggal: { gte: addDays(hariIni, -CONTOH.length), lt: hariIni } },
  });
  const umpanAda = await prisma.feedback.count({ where: { userId: user.id, dataContoh: true } });
  const rekapAda = await prisma.rekapSesi.count({
    where: { userId: user.id, dataContoh: true, kegiatanJeda: { not: Prisma.DbNull }, sesi: { not: Prisma.DbNull } },
  });
  if (user.jamBangun === null) {
    await prisma.user.update({ where: { id: user.id }, data: { jamBangun: "06:30", targetTidurMenit: 450 } });
  }
  // Check-in lama memakai kalimat "Tingkat lelahmu ..."; isi ulang supaya ikut bahasa yang baru.
  // Termasuk check-in hari ini milik pengunjung demo sebelum pembaruan: akun demo dipakai bersama.
  const lama = { userId: user.id, alasan: { startsWith: "Tingkat lelahmu" } };
  const kalimatLama = await prisma.checkin.count({ where: lama });
  if (kalimatLama === 0 && sudahAda === CONTOH.length && umpanAda === CONTOH_UMPAN.length && rekapAda === CONTOH_UMPAN.length) return user;

  await prisma.$transaction(async (tx) => {
    await tx.plan.deleteMany({ where: { userId: user.id, checkin: { OR: [{ tanggal: { lt: hariIni } }, lama] } } });
    await tx.checkin.deleteMany({ where: lama });
    await tx.checkin.deleteMany({ where: { userId: user.id, tanggal: { lt: hariIni } } });

    const medians: number[] = [];
    for (let i = 0; i < CONTOH.length; i++) {
      const c = CONTOH[i];
      const tanggal = addDays(hariIni, i - CONTOH.length);
      const trials = percobaan(c.median, i);
      const med = median(trials);
      const baseline = baselineFrom(medians);
      const hasil = scoreFatigue({
        sleepHours: c.tidur,
        stress: c.stres as 1 | 2 | 3 | 4 | 5,
        reactionSlowdownPct: slowdownPct(med, baseline),
      });
      const checkin = await tx.checkin.create({
        data: {
          userId: user.id,
          tanggal,
          jamTidur: c.tidur,
          stres: c.stres,
          jamLayar: c.layar,
          medianReaksiMs: med,
          jumlahLambat: trials.filter((t) => t >= REACTION.slowMs).length,
          percobaanMs: trials,
          baselineMs: baseline,
          poin: hasil.points,
          tingkatLelah: hasil.level,
          alasan: hasil.reason,
          dataContoh: true,
        },
      });
      medians.push(med);

      const ub = CONTOH_UMPAN.find((u) => u.hari === i);
      if (ub) {
        const cukup = hasil.level === "tinggi";
        const jumlah = cukup ? 2 : 3;
        const waktu = new Date(`${tanggal}T12:30:00Z`);
        const plan = await tx.plan.create({
          data: {
            userId: user.id,
            checkinId: checkin.id,
            jamBerhenti: "22:30",
            modeCukup: cukup,
            ceritaTugas: "Data contoh.",
            hasil: rencanaContoh(SESSION_LIMIT_MIN[hasil.level], jumlah),
            sumber: "cadangan",
            dataContoh: true,
            createdAt: waktu,
          },
        });
        await tx.feedback.create({
          data: {
            userId: user.id,
            planId: plan.id,
            membantu: ub.membantu,
            catatan: ub.catatan,
            sesiSelesai: Math.min(ub.selesai, jumlah),
            sesiTotal: jumlah,
            dataContoh: true,
            createdAt: new Date(waktu.getTime() + 3 * 3600_000),
          },
        });
        const selesai = Math.min(ub.selesai, jumlah);
        const batas = SESSION_LIMIT_MIN[hasil.level];
        await tx.rekapSesi.create({
          data: {
            userId: user.id,
            planId: plan.id,
            fokusMenit: sesiContoh(i, batas, jumlah, selesai).reduce((a, x) => a + x.menitFokus, 0),
            sesi: sesiContoh(i, batas, jumlah, selesai),
            sesiTuntas: selesai,
            sesiTotal: jumlah,
            jedaDiambil: Math.max(0, selesai - 1),
            kaliDitahan: ub.tab > 2 ? 1 : 0,
            kaliTinggalTab: ub.tab,
            jedaDitambah: ub.tab >= 3 ? 5 : 0,
            // Pola contoh: Rani rajin peregangan dan latihan napas, jarang istirahat mata.
            // Peregangan juga dinilai membantu; latihan napas pernah dinilai kurang.
            kegiatanJeda: {
              mata: { disarankan: Math.max(0, selesai - 1), dilakukan: 0, membantu: 0, kurang: 0 },
              regang: { disarankan: Math.max(0, selesai - 1), dilakukan: Math.max(0, selesai - 1), membantu: Math.max(0, selesai - 1), kurang: 0 },
              napas: { disarankan: Math.max(0, selesai - 1), dilakukan: Math.max(0, selesai - 2), membantu: 0, kurang: Math.min(1, Math.max(0, selesai - 2)) },
            },
            dataContoh: true,
            createdAt: new Date(waktu.getTime() + 3 * 3600_000),
          },
        });
      }
    }
  });

  return user;
}

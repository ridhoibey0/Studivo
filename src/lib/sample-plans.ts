// DATA CONTOH untuk landing page. Bukan data pengguna dan bukan keluaran AI langsung.
// Bentuknya mengikuti format balasan di PRD (sesi, ditunda, pesan) plus jeda.

import type { FatigueLevel } from "./fatigue";

export type PlanItem =
  | { kind: "sesi"; tugas: string; mulai: string; selesai: string; alasan: string }
  | { kind: "jeda"; mulai: string; selesai: string; label: string };

export type SampleCheckin = {
  tidurJam: number;
  stres: number;
  reaksiMs: number;
  selisihPct: number; // terhadap baseline
  poin: number;
  level: FatigueLevel;
  alasan: string;
};

export type SamplePlan = {
  jamBerhenti: string;
  items: PlanItem[];
  ditunda: { tugas: string; alasan: string }[];
  pesan: string;
};

export const BASELINE_MS = 344;

export const SAMPLE_STORY =
  "Kuis Statistika besok jam 8 pagi. Laporan praktikum Kimia dikumpulkan besok jam 23.59. Rangkuman Sejarah bab 4 untuk Senin depan.";

export const CHECKIN_SEGAR: SampleCheckin = {
  tidurJam: 7.5,
  stres: 2,
  reaksiMs: 338,
  selisihPct: -2,
  poin: 0,
  level: "rendah",
  alasan: "Tidur, stres, dan reaksimu masih dalam batas biasamu.",
};

export const CHECKIN_LELAH: SampleCheckin = {
  tidurJam: 4,
  stres: 4,
  reaksiMs: 402,
  selisihPct: 17,
  poin: 3,
  level: "tinggi",
  alasan:
    "Rencana paling ringan disarankan karena kamu tidur 4 jam, stresmu di angka 4 dari 5, dan reaksimu 17% lebih lambat dari biasanya.",
};

const segarSesiAwal: PlanItem[] = [
  {
    kind: "sesi",
    tugas: "Kuis Statistika: ulang materi",
    mulai: "19:30",
    selesai: "20:20",
    alasan: "Kuis besok pagi, jadi dikerjakan saat kamu paling segar.",
  },
  { kind: "jeda", mulai: "20:20", selesai: "20:25", label: "Jeda, jauh dari layar" },
  {
    kind: "sesi",
    tugas: "Laporan Kimia: hasil dan pembahasan",
    mulai: "20:25",
    selesai: "21:15",
    alasan: "Tenggat besok malam. Satu sesi penuh untuk bagian terberat.",
  },
  { kind: "jeda", mulai: "21:15", selesai: "21:20", label: "Jeda, jauh dari layar" },
];

const lelahSesi: PlanItem[] = [
  {
    kind: "sesi",
    tugas: "Kuis Statistika: ulang rumus inti",
    mulai: "19:30",
    selesai: "19:55",
    alasan: "Kuis besok pagi paling mendesak, jadi dikerjakan pertama.",
  },
  { kind: "jeda", mulai: "19:55", selesai: "20:10", label: "Jeda, jauh dari layar" },
  {
    kind: "sesi",
    tugas: "Kuis Statistika: latihan soal",
    mulai: "20:10",
    selesai: "20:35",
    alasan: "Sesi dibatasi 25 menit karena rencana paling ringan disarankan.",
  },
  { kind: "jeda", mulai: "20:35", selesai: "20:50", label: "Jeda, jauh dari layar" },
  {
    kind: "sesi",
    tugas: "Laporan Kimia: bagian hasil",
    mulai: "20:50",
    selesai: "21:15",
    alasan: "Tenggat besok 23.59. Bagian lain bisa disambung besok sore.",
  },
  { kind: "jeda", mulai: "21:15", selesai: "21:30", label: "Jeda, jauh dari layar" },
  {
    kind: "sesi",
    tugas: "Laporan Kimia: pembahasan",
    mulai: "21:30",
    selesai: "21:55",
    alasan: "Sesi terakhir. Jeda dibuat 15 menit karena rencana paling ringan disarankan.",
  },
];

/** Kunci: `${kondisi}-${cukup ? "cukup" : "penuh"}` */
export const SAMPLE_PLANS: Record<
  "segar-penuh" | "segar-cukup" | "lelah-penuh" | "lelah-cukup",
  SamplePlan
> = {
  "segar-penuh": {
    jamBerhenti: "22:30",
    items: [
      ...segarSesiAwal,
      {
        kind: "sesi",
        tugas: "Rangkuman Sejarah bab 4",
        mulai: "21:20",
        selesai: "22:00",
        alasan: "Masih ada waktu sebelum jam berhenti, jadi dicicil 40 menit.",
      },
    ],
    ditunda: [],
    pesan: "Kondisimu baik. Ketiga tugas dapat bagian, dan kamu selesai 30 menit sebelum jam berhenti.",
  },
  "segar-cukup": {
    jamBerhenti: "22:30",
    items: [
      ...segarSesiAwal,
      {
        kind: "sesi",
        tugas: "Kuis Statistika: latihan soal",
        mulai: "21:20",
        selesai: "21:40",
        alasan: "Sisa waktu dipakai untuk tugas yang paling dekat tenggatnya.",
      },
    ],
    ditunda: [
      { tugas: "Rangkuman Sejarah bab 4", alasan: "Mode cukup aktif. Tenggatnya Senin depan, lebih dari 24 jam lagi." },
    ],
    pesan: "Hanya tugas bertenggat dalam 24 jam yang dijadwalkan malam ini.",
  },
  "lelah-penuh": {
    jamBerhenti: "22:00",
    items: lelahSesi,
    ditunda: [
      { tugas: "Rangkuman Sejarah bab 4", alasan: "Tidak muat sebelum jam berhenti 22.00, dan tenggatnya masih Senin depan." },
    ],
    pesan: "Kuis dan laporan dulu. Rangkuman bisa menunggu.",
  },
  "lelah-cukup": {
    jamBerhenti: "22:00",
    items: lelahSesi,
    ditunda: [
      { tugas: "Rangkuman Sejarah bab 4", alasan: "Mode cukup aktif. Tenggatnya Senin depan, lebih dari 24 jam lagi." },
    ],
    pesan: "Cukup selesaikan yang utama malam ini, lalu tidur.",
  },
};

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function durationMin(a: string, b: string): number {
  return toMinutes(b) - toMinutes(a);
}

/** Tampilan jam gaya Indonesia: 19.30 */
export function idTime(hhmm: string): string {
  return hhmm.replace(":", ".");
}

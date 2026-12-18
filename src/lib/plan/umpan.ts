import { SESSION_LIMIT_MIN, type FatigueLevel } from "@/lib/fatigue";

// Umpan balik "tidak membantu" beserta alasannya dipakai untuk menyesuaikan rencana berikutnya.
// Aturannya tetap dan bisa dijelaskan. Penyesuaian tidak pernah melewati batas sesi
// dari jenis rencana, dan pengguna boleh mematikannya.

export const ALASAN_TIDAK = [
  { nilai: "terlalu_panjang", label: "Sesi terlalu panjang" },
  { nilai: "terlalu_pendek", label: "Sesi terlalu pendek" },
  { nilai: "urutan", label: "Urutan tugas kurang pas" },
  { nilai: "terlalu_banyak", label: "Tugasnya terlalu banyak" },
] as const;

export type AlasanTidak = (typeof ALASAN_TIDAK)[number]["nilai"];
export const ALASAN_NILAI = ALASAN_TIDAK.map((a) => a.nilai) as [AlasanTidak, ...AlasanTidak[]];

export function labelAlasan(a: string | null | undefined): string | null {
  return ALASAN_TIDAK.find((x) => x.nilai === a)?.label ?? null;
}

/** Batas sesi paling pendek yang dipakai saat pengguna bilang sesinya terlalu panjang. */
const SESI_TERPENDEK = 20;

export type Penyesuaian = {
  alasan: AlasanTidak;
  /** Panjang sesi yang dipakai menyusun malam ini (tidak pernah lebih dari batas jenis rencana). */
  targetSesi: number;
  /** Pakai panjang sesi penuh, tidak dibagi rata. */
  sesiPenuh: boolean;
  /** Mode cukup disarankan menyala. */
  sarankanCukup: boolean;
  /** Sarankan menandai tugas yang mau didahulukan. */
  sarankanDahulukan: boolean;
  /** Satu kalimat untuk pengguna. */
  pesan: string;
  /** Kalimat pendek untuk alasan sesi, misalnya "sesuai umpan balikmu kemarin". */
  alasanBatas: string | null;
};

export function penyesuaianDariUmpan(
  fb: { membantu: boolean; alasan: string | null } | null,
  level: FatigueLevel,
): Penyesuaian | null {
  if (!fb || fb.membantu || !fb.alasan) return null;
  const batas = SESSION_LIMIT_MIN[level];
  const dasar = { targetSesi: batas, sesiPenuh: false, sarankanCukup: false, sarankanDahulukan: false, alasanBatas: null };

  switch (fb.alasan as AlasanTidak) {
    case "terlalu_panjang": {
      const target = Math.max(SESI_TERPENDEK, batas - 10);
      if (target >= batas) {
        return {
          ...dasar,
          alasan: "terlalu_panjang",
          pesan: `Kemarin sesinya terasa terlalu panjang. Sesi malam ini sudah ${batas} menit, yang paling pendek di Studivo.`,
        };
      }
      return {
        ...dasar,
        alasan: "terlalu_panjang",
        targetSesi: target,
        alasanBatas: "sesuai umpan balikmu bahwa sesi kemarin terasa terlalu panjang",
        pesan: `Kemarin sesinya terasa terlalu panjang, jadi sesi malam ini paling lama ${target} menit (biasanya ${batas}).`,
      };
    }
    case "terlalu_pendek":
      return {
        ...dasar,
        alasan: "terlalu_pendek",
        sesiPenuh: true,
        pesan: `Kemarin sesinya terasa terlalu pendek. Sesi malam ini dibuat penuh ${batas} menit, batas paling lama untuk rencanamu malam ini.`,
      };
    case "urutan":
      return {
        ...dasar,
        alasan: "urutan",
        sarankanDahulukan: true,
        pesan: "Kemarin urutannya kurang pas. Tandai tugas yang mau dikerjakan dulu di langkah berikutnya.",
      };
    case "terlalu_banyak":
      return {
        ...dasar,
        alasan: "terlalu_banyak",
        sarankanCukup: true,
        pesan: "Kemarin tugasnya terasa terlalu banyak. Mode cukup dinyalakan supaya hanya tugas 24 jam ke depan yang dijadwalkan.",
      };
    default:
      return null;
  }
}

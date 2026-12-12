// Aturan tingkat lelah sesuai PRD bagian "Perhitungan tingkat lelah".
// Tanpa AI, supaya bisa dijelaskan apa adanya. Ambang masih aturan awal.

export type FatigueLevel = "rendah" | "sedang" | "tinggi";

export const THRESHOLDS = {
  sleepHours: 6, // tidur kurang dari ini = 1 poin
  stress: 4, // stres 4 atau 5 = 1 tanda lelah
  reactionSlowdownPct: 15, // 15% atau lebih lambat dari reaksi biasa = 1 tanda lelah
} as const;

export const SESSION_LIMIT_MIN: Record<FatigueLevel, number> = {
  rendah: 50,
  sedang: 35,
  tinggi: 25,
};

export const REACTION = {
  trials: 8,
  practice: 2, // percobaan latihan, tidak dicatat
  slowMs: 500, // ≥500 ms dihitung respons lambat
  minDelayMs: 1500,
  maxDelayMs: 4000,
  baselineCheckins: 3,
} as const;

export const MIN_BREAK_MIN = 5;

/** Panjang jeda antar sesi menurut tingkat lelah. Makin lelah, makin panjang jedanya. */
export const BREAK_MIN: Record<FatigueLevel, number> = {
  rendah: 5,
  sedang: 10,
  tinggi: 15,
};

export function median(xs: number[]): number {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
}

/** Baseline = median dari median reaksi 3 check-in pertama. Null jika belum ada 3. */
export function baselineFrom(firstMedians: number[]): number | null {
  if (firstMedians.length < REACTION.baselineCheckins) return null;
  return median(firstMedians.slice(0, REACTION.baselineCheckins));
}

/** Persentase selisih median terhadap baseline. Positif = lebih lambat. */
export function slowdownPct(medianMs: number | null, baselineMs: number | null): number | null {
  if (medianMs === null || baselineMs === null || baselineMs <= 0) return null;
  return Math.round(((medianMs - baselineMs) / baselineMs) * 100);
}

export type FatigueInput = {
  sleepHours: number;
  stress: 1 | 2 | 3 | 4 | 5;
  /** Persentase selisih median reaksi terhadap baseline. null = baseline belum ada atau tes dilewati. */
  reactionSlowdownPct: number | null;
  /** true bila pengguna melewati tes reaksi. */
  reactionSkipped?: boolean;
};

export type FatigueResult = {
  points: number;
  level: FatigueLevel;
  factors: { sleep: boolean; stress: boolean; reaction: boolean | null };
  reason: string;
};

export function scoreFatigue(input: FatigueInput): FatigueResult {
  const sleep = input.sleepHours < THRESHOLDS.sleepHours;
  const stress = input.stress >= THRESHOLDS.stress;
  const reaction =
    input.reactionSlowdownPct === null
      ? null
      : input.reactionSlowdownPct >= THRESHOLDS.reactionSlowdownPct;

  const points = Number(sleep) + Number(stress) + Number(reaction === true);
  const level: FatigueLevel = points === 0 ? "rendah" : points === 1 ? "sedang" : "tinggi";

  return { points, level, factors: { sleep, stress, reaction }, reason: explain(input, level, { sleep, stress, reaction }) };
}

function explain(
  input: FatigueInput,
  level: FatigueLevel,
  f: { sleep: boolean; stress: boolean; reaction: boolean | null },
): string {
  const parts: string[] = [];
  if (f.sleep) parts.push(`kamu tidur ${formatHours(input.sleepHours)}`);
  if (f.stress) parts.push(`stresmu di angka ${input.stress} dari 5`);
  if (f.reaction && input.reactionSlowdownPct !== null)
    parts.push(`reaksimu ${Math.round(input.reactionSlowdownPct)}% lebih lambat dari biasanya`);

  const catatan = input.reactionSkipped ? " Tes reaksi dilewati, jadi reaksi tidak ikut dihitung." : "";
  if (parts.length === 0) {
    return `Tidur dan stresmu masih dalam batas${input.reactionSkipped ? "" : ", begitu juga reaksimu"}. Rencana bisa disusun seperti biasa.${catatan}`;
  }
  const saran = level === "tinggi" ? "Rencana paling ringan disarankan" : "Rencana ringan disarankan";
  return `${saran} karena ${joinId(parts)}.${catatan}`;
}

/** "1 tanda lelah" / "Tanpa tanda lelah". Pengganti istilah "poin". */
export function tandaLelah(n: number): string {
  return n === 0 ? "tanpa tanda lelah" : `${n} dari 3 tanda lelah`;
}

export function formatHours(h: number): string {
  return `${String(h).replace(".", ",")} jam`;
}

function joinId(parts: string[]): string {
  if (parts.length === 1) return parts[0];
  return `${parts.slice(0, -1).join(", ")} dan ${parts[parts.length - 1]}`;
}

/**
 * Nama yang dilihat pengguna menyebut jenis rencananya, bukan menilai orangnya.
 * Nilai di database tetap rendah/sedang/tinggi.
 */
export const LEVEL_STYLE: Record<FatigueLevel, { text: string; bg: string; dot: string; label: string; judul: string }> = {
  rendah: { text: "text-rendah", bg: "bg-rendah/10", dot: "bg-rendah", label: "Biasa", judul: "Rencana biasa" },
  sedang: { text: "text-sedang", bg: "bg-sedang/10", dot: "bg-sedang", label: "Ringan", judul: "Rencana ringan" },
  tinggi: { text: "text-berat", bg: "bg-berat/10", dot: "bg-berat", label: "Paling ringan", judul: "Rencana paling ringan" },
};

/** Menit dari bersiap tidur sampai benar-benar tidur. */
export const PERSIAPAN_TIDUR_MIN = 30;
export const TARGET_TIDUR_PILIHAN = [420, 450, 480, 510, 540] as const;

/** Jam berhenti = jam bangun - target tidur - waktu bersiap, dibulatkan ke bawah ke 5 menit. Hasil "HH:MM". */
export function jamBerhentiDari(jamBangun: string, targetTidurMenit: number): string {
  const [h, m] = jamBangun.split(":").map(Number);
  const menit = Math.floor((h * 60 + m - targetTidurMenit - PERSIAPAN_TIDUR_MIN) / 5) * 5;
  const x = ((menit % 1440) + 1440) % 1440;
  return `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
}

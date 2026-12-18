// Rekomendasi jeda dari kondisi check-in malam ini. Aturan tetap, tanpa AI, supaya bisa dijelaskan.
// Bukan saran medis: hanya kegiatan ringan saat jeda belajar.

import { THRESHOLDS, type FatigueLevel } from "@/lib/fatigue";

export type Kegiatan = "mata" | "napas" | "regang" | "air" | "jalan";

export type ItemJeda = {
  jenis: Kegiatan;
  judul: string;
  cara: string;
  /** Perkiraan lama kegiatan, dalam detik. */
  detik: number;
  /** Kenapa kegiatan ini dipilih malam ini. */
  alasan: string;
};

export type KondisiJeda = {
  level: FatigueLevel;
  jamLayar: number;
  stres: number;
  jamTidur: number;
  /** Selisih reaksi dari baseline (persen). Null jika baseline belum ada. */
  reaksiPct: number | null;
};

/** Catatan satu kegiatan: disarankan, dilakukan, dan dinilai membantu atau kurang membantu. */
export type CatatanKegiatan = { disarankan: number; dilakukan: number; membantu?: number; kurang?: number };

/** Berapa kali tiap kegiatan disarankan, dilakukan, dan dinilai, dari malam-malam sebelumnya. */
export type RiwayatJeda = Partial<Record<Kegiatan, CatatanKegiatan>>;

/** Penilaian sebanyak ini baru dipakai untuk mengurutkan saran. */
const NILAI_MIN = 2;

/** Kegiatan yang sudah disarankan sebanyak ini dianggap punya cukup riwayat untuk dinilai. */
const RIWAYAT_MIN = 3;

/** Waktu layar sebanyak ini atau lebih membuat istirahat mata didahulukan. */
export const LAYAR_BANYAK_JAM = 6;

const DASAR: Record<Kegiatan, Omit<ItemJeda, "alasan">> = {
  mata: {
    jenis: "mata",
    judul: "Istirahat mata",
    cara: "Lihat benda yang jaraknya 6 meter atau lebih selama 20 detik. Ulangi 3 kali, kedipkan mata pelan di antaranya.",
    detik: 60,
  },
  napas: {
    jenis: "napas",
    judul: "Latihan napas",
    cara: "Tarik napas lewat hidung 4 hitungan, hembuskan lewat mulut 6 hitungan. Ulangi 6 kali.",
    detik: 60,
  },
  regang: {
    jenis: "regang",
    judul: "Peregangan ringan",
    cara: "Berdiri. Putar bahu ke belakang 10 kali, miringkan kepala ke kiri dan kanan masing-masing 15 detik, lalu angkat kedua tangan ke atas.",
    detik: 120,
  },
  air: {
    jenis: "air",
    judul: "Minum air",
    cara: "Ambil segelas air putih. Sekalian berdiri dari kursi.",
    detik: 60,
  },
  jalan: {
    jenis: "jalan",
    judul: "Jalan tanpa ponsel",
    cara: "Keluar kamar sebentar. Ponsel ditinggal di meja dengan layar menghadap ke bawah.",
    detik: 300,
  },
};

const koma = (n: number) => String(n).replace(".", ",");

/**
 * Pilih 2 sampai 3 kegiatan untuk jeda ke-`ke` (mulai dari 1) yang panjangnya `menit`.
 * Urutan prioritas: kondisi malam ini dulu, lalu berapa lama sudah duduk, lalu panjang jeda.
 */
export function rekomendasiJeda(k: KondisiJeda, ke: number, menit: number, riwayat: RiwayatJeda = {}): ItemJeda[] {
  const pilih: ItemJeda[] = [];
  const tambah = (jenis: Kegiatan, alasan: string) => {
    if (!pilih.some((p) => p.jenis === jenis)) pilih.push({ ...DASAR[jenis], alasan });
  };

  if (k.reaksiPct !== null && k.reaksiPct >= THRESHOLDS.reactionSlowdownPct)
    tambah("mata", `Hasil tes reaksimu ${k.reaksiPct}% lebih lambat dari biasanya.`);
  if (k.jamLayar >= LAYAR_BANYAK_JAM) tambah("mata", `Waktu layarmu hari ini ${koma(k.jamLayar)} jam.`);
  if (k.stres >= THRESHOLDS.stress) tambah("napas", `Stresmu ${k.stres} dari 5 saat check-in.`);
  if (ke >= 2) tambah("regang", `Kamu sudah duduk selama ${ke} sesi.`);
  if (menit >= 15) tambah("jalan", `Jeda ini ${menit} menit, cukup untuk jalan sebentar.`);
  if (k.jamTidur < THRESHOLDS.sleepHours) tambah("air", `Tidurmu semalam ${koma(k.jamTidur)} jam. Berdiri sebentar bisa membantu kalau mulai mengantuk.`);

  // Cadangan umum, dipakai bila kondisi di atas belum memberi cukup kegiatan.
  tambah("mata", "Matamu menatap layar sepanjang sesi tadi.");
  tambah("regang", "Kamu duduk sepanjang sesi tadi.");
  tambah("air", "Berdiri dari kursi sekalian minum.");
  tambah("napas", "Satu menit napas pelan sebelum sesi berikutnya.");

  // Belajar dari riwayat. Penilaianmu lebih kuat dari sekadar dilakukan atau tidak:
  // kegiatan yang kamu nilai membantu naik, yang kamu nilai kurang membantu atau jarang dilakukan turun.
  const rate = (j: Kegiatan) => {
    const r = riwayat[j];
    return r && r.disarankan >= RIWAYAT_MIN ? r.dilakukan / r.disarankan : null;
  };
  const nilai = (j: Kegiatan): "suka" | "kurang" | null => {
    const r = riwayat[j];
    const ya = r?.membantu ?? 0;
    const tidak = r?.kurang ?? 0;
    if (ya + tidak < NILAI_MIN) return null;
    return ya > tidak ? "suka" : tidak > ya ? "kurang" : null;
  };
  const skor = (j: Kegiatan) => {
    const n = nilai(j);
    if (n === "suka") return 0;
    if (n === "kurang") return 2;
    const x = rate(j);
    return x !== null && x < 1 / 3 ? 2 : 1;
  };
  pilih.sort((a, b) => skor(a.jenis) - skor(b.jenis));
  for (const p of pilih) {
    const r = riwayat[p.jenis];
    const x = rate(p.jenis);
    if (r && nilai(p.jenis) === "suka") p.alasan += ` Kamu menilainya membantu (${r.membantu} kali).`;
    else if (r && x !== null && x >= 0.6) p.alasan += ` Kamu biasa melakukannya (${r.dilakukan} dari ${r.disarankan} kali).`;
  }

  // Jaga agar total kegiatan muat di dalam jeda (sisakan waktu untuk benar-benar istirahat).
  const batas = menit * 60;
  const hasil: ItemJeda[] = [];
  let total = 0;
  for (const p of pilih) {
    if (hasil.length >= 3) break;
    if (hasil.length >= 2 && total + p.detik > batas) break;
    hasil.push(p);
    total += p.detik;
  }
  return hasil;
}

/** Saran menambah 5 menit jeda, dari sinyal sesi yang baru selesai. Null jika tidak perlu atau tidak muat. */
export function saranTambahJeda(p: {
  level: FatigueLevel;
  ke: number;
  sesiTab: number;
  sesiTahan: number;
  /** Menit antara perkiraan selesai rencana dan jam berhenti. */
  longgarMenit: number;
}): { menit: number; alasan: string } | null {
  const menit = 5;
  if (p.longgarMenit < menit) return null;
  if (p.sesiTab >= 2) return { menit, alasan: `Kamu pindah tab ${p.sesiTab} kali di sesi tadi. Bisa jadi itu tanda lelah.` };
  if (p.sesiTahan >= 2) return { menit, alasan: `Kamu menahan timer ${p.sesiTahan} kali di sesi tadi.` };
  if (p.level === "tinggi" && p.ke >= 2) return { menit, alasan: `Hasil check-in menyarankan rencana paling ringan, dan ini sudah jeda ke-${p.ke}.` };
  return null;
}

/** Hitung kegiatan yang disarankan, dilakukan, dan dinilai dari status timer satu malam. */
export function hitungKegiatan(
  jedaIndeks: { indeks: number; ke: number; menit: number }[],
  selesai: string[],
  k: KondisiJeda,
  riwayat: RiwayatJeda,
  dinilai: Record<string, boolean> = {},
): Record<Kegiatan, Required<CatatanKegiatan>> {
  const out = { mata: z(), napas: z(), regang: z(), air: z(), jalan: z() };
  for (const j of jedaIndeks) {
    for (const item of rekomendasiJeda(k, j.ke, j.menit, riwayat)) {
      const key = `${j.indeks}:${item.jenis}`;
      out[item.jenis].disarankan++;
      if (!selesai.includes(key)) continue;
      out[item.jenis].dilakukan++;
      if (dinilai[key] === true) out[item.jenis].membantu++;
      if (dinilai[key] === false) out[item.jenis].kurang++;
    }
  }
  return out;
}
const z = () => ({ disarankan: 0, dilakukan: 0, membantu: 0, kurang: 0 });

export const NAMA_KEGIATAN: Record<Kegiatan, string> = {
  mata: "Istirahat mata",
  napas: "Latihan napas",
  regang: "Peregangan",
  air: "Minum air",
  jalan: "Jalan tanpa ponsel",
};

/** Gabungkan banyak catatan kegiatan (dari beberapa malam) jadi satu riwayat. */
export function gabungRiwayat(list: unknown[]): RiwayatJeda {
  const out: RiwayatJeda = {};
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    for (const [j, v] of Object.entries(item as Record<string, unknown>)) {
      if (!(j in DASAR) || !v || typeof v !== "object") continue;
      const { disarankan, dilakukan, membantu, kurang } = v as Record<string, unknown>;
      if (typeof disarankan !== "number" || typeof dilakukan !== "number") continue;
      const angka = (x: unknown) => (typeof x === "number" && x > 0 ? x : 0);
      const cur = out[j as Kegiatan] ?? { disarankan: 0, dilakukan: 0, membantu: 0, kurang: 0 };
      out[j as Kegiatan] = {
        disarankan: cur.disarankan + disarankan,
        dilakukan: cur.dilakukan + Math.min(dilakukan, disarankan),
        membantu: (cur.membantu ?? 0) + angka(membantu),
        kurang: (cur.kurang ?? 0) + angka(kurang),
      };
    }
  }
  return out;
}

export function lamaKegiatan(detik: number): string {
  return detik < 60 ? `${detik} detik` : `${Math.round(detik / 60)} menit`;
}

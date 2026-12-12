// Logika timer sesi. Fungsi murni: semua waktu dalam epoch ms, dihitung dari jam
// (bukan jumlah tick), supaya tetap tepat walau tab ditutup atau ponsel terkunci.

import { MIN_BREAK_MIN } from "../fatigue";
import type { Rencana } from "./schema";
import { onTimeline, toMin } from "../time";

export type Langkah =
  | { jenis: "sesi"; no: number; tugas: string; alasan: string; menit: number; /** Jam mulai di rencana, "HH:MM". */ mulai?: string }
  | { jenis: "jeda"; menit: number };

export type TimerState = {
  v: 1;
  /** Indeks langkah aktif. Sama dengan langkah.length jika semua sudah lewat. */
  i: number;
  status: "siap" | "jalan" | "berhenti" | "selesai";
  /** Sisa waktu langkah aktif saat tidak berjalan. */
  sisaMs: number;
  /** Kapan langkah aktif habis, saat berjalan. */
  akhirPada: number | null;
  /** Nomor sesi (mulai 1) yang dituntaskan. */
  tuntas: number[];
  /** Nomor sesi yang dilewati. */
  dilewati: number[];
  // Rekap (opsional supaya progres lama tetap terbaca).
  /** Total waktu sesi yang benar-benar berjalan. */
  fokusMs?: number;
  /** Awal potongan waktu yang sedang berjalan. */
  segmenMulai?: number | null;
  ditahan?: number;
  tinggalTab?: number;
  /** Jeda yang dijalani sampai habis (tidak dilewati). */
  jedaDiambil?: number;
  // Sinyal per sesi: dihitung ulang setiap kali sesi baru dimulai, dibaca saat jeda sesudahnya.
  sesiTab?: number;
  sesiTahan?: number;
  /** Menit tambahan pada langkah aktif (hanya jeda). */
  ekstraMenit?: number;
  /** Total menit jeda yang ditambahkan malam ini. */
  jedaDitambah?: number;
  /** Jeda aktif adalah perpanjangan setelah pengguna memilih "masih capek". */
  jedaUlang?: boolean;
  /** Indeks langkah jeda yang dilewati. */
  jedaDilewati?: number[];
  /** Kegiatan jeda yang ditandai sudah dilakukan, bentuk "indeks:jenis". */
  kegiatanSelesai?: string[];
  /** Penilaian kegiatan jeda, kunci "indeks:jenis": true = membantu, false = kurang membantu. */
  nilaiKegiatan?: Record<string, boolean>;
  // Data per sesi, kunci = nomor sesi.
  /** Kapan sesi pertama kali dimulai (epoch ms). */
  sesiMulai?: Record<string, number>;
  /** Waktu fokus yang benar-benar berjalan per sesi (ms). */
  sesiFokus?: Record<string, number>;
  // Penyesuaian jadwal (lihat pulih.ts).
  /** Urutan langkah setelah jadwal disesuaikan. Langkah sebelum titik penyesuaian tidak berubah. */
  revisi?: Langkah[];
  /** Nomor sesi yang ditunda oleh penyesuaian jadwal. */
  ditundaUlang?: number[];
  /** Kapan jadwal terakhir disesuaikan (epoch ms). */
  disesuaikanPada?: number;
  /** Tanda penawaran penyesuaian yang ditolak, supaya tidak muncul lagi untuk keadaan yang sama. */
  tolakPenyesuaian?: string;
};

export type StatusSesi = "selesai" | "dihentikan" | "dilewati" | "ditunda" | "belum";

/** Catatan satu sesi untuk rekap dan dashboard. */
export type SesiAktual = {
  no: number;
  tugas: string;
  /** Jam mulai di rencana awal, "HH:MM". */
  rencanaMulai: string | null;
  /** Jam mulai sebenarnya, "HH:MM" waktu perangkat. Null jika belum dimulai. */
  mulaiAktual: string | null;
  menitRencana: number;
  /** Panjang setelah jadwal disesuaikan. Null jika tidak berubah. */
  menitDisesuaikan: number | null;
  menitFokus: number;
  status: StatusSesi;
};

export type Rekap = {
  fokusMenit: number;
  sesiTuntas: number;
  sesiTotal: number;
  jedaDiambil: number;
  kaliDitahan: number;
  kaliTinggalTab: number;
  sesi?: SesiAktual[];
};

export type TimerEvent = "sesi-habis" | "jeda-habis" | "semua-selesai";

const MENIT = 60_000;

/** Ubah rencana tersimpan jadi urutan sesi dan jeda. Jeda = celah di rencana, minimal 5 menit. */
export function susunLangkah(rencana: Rencana, jamSekarang: string): Langkah[] {
  const anchor = toMin(jamSekarang);
  const sesi = rencana.sesi
    .map((s) => ({ ...s, start: onTimeline(s.mulai, anchor) }))
    .sort((a, b) => a.start - b.start);
  const out: Langkah[] = [];
  sesi.forEach((s, idx) => {
    if (idx > 0) {
      const prev = sesi[idx - 1];
      out.push({ jenis: "jeda", menit: Math.max(MIN_BREAK_MIN, s.start - (prev.start + prev.durasi_menit)) });
    }
    out.push({ jenis: "sesi", no: idx + 1, tugas: s.tugas, alasan: s.alasan, menit: s.durasi_menit, mulai: s.mulai });
  });
  return out;
}

export function awal(langkah: Langkah[]): TimerState {
  return {
    v: 1,
    i: 0,
    status: langkah.length ? "siap" : "selesai",
    sisaMs: (langkah[0]?.menit ?? 0) * MENIT,
    akhirPada: null,
    tuntas: [],
    dilewati: [],
    fokusMs: 0,
    segmenMulai: null,
    ditahan: 0,
    tinggalTab: 0,
    jedaDiambil: 0,
  };
}

export function sisaMs(s: TimerState, now: number): number {
  if (s.status === "jalan" && s.akhirPada !== null) return Math.max(0, s.akhirPada - now);
  return s.sisaMs;
}

/** Urutan langkah yang berlaku: hasil penyesuaian jadwal jika ada, jika tidak rencana awal. */
export function langkahBerlaku(s: TimerState, asli: Langkah[]): Langkah[] {
  return s.revisi ?? asli;
}

/** Tutup potongan waktu yang sedang berjalan; jika langkahnya sesi, tambahkan ke waktu fokus. */
function tutupSegmen(s: TimerState, langkah: Langkah[], end: number): TimerState {
  if (s.segmenMulai == null) return s;
  const l = langkah[s.i];
  if (l?.jenis !== "sesi") return { ...s, segmenMulai: null };
  const tambah = Math.max(0, end - s.segmenMulai);
  const key = String(l.no);
  return {
    ...s,
    fokusMs: (s.fokusMs ?? 0) + tambah,
    sesiFokus: { ...s.sesiFokus, [key]: (s.sesiFokus?.[key] ?? 0) + tambah },
    segmenMulai: null,
  };
}

/** Catat jam mulai sesi aktif, hanya saat pertama kali dimulai. */
function catatMulai(s: TimerState, langkah: Langkah[], now: number): TimerState {
  const l = langkah[s.i];
  if (l?.jenis !== "sesi" || s.sesiMulai?.[String(l.no)] !== undefined) return s;
  return { ...s, sesiMulai: { ...s.sesiMulai, [String(l.no)]: now } };
}

export function mulai(s: TimerState, langkah: Langkah[], now: number): TimerState {
  if (s.status !== "siap" && s.status !== "berhenti") return s;
  return catatMulai({ ...s, status: "jalan", akhirPada: now + s.sisaMs, segmenMulai: now }, langkah, now);
}

export function tahan(s: TimerState, langkah: Langkah[], now: number): TimerState {
  if (s.status !== "jalan") return s;
  const t = tutupSegmen(s, langkah, now);
  const diSesi = langkah[s.i]?.jenis === "sesi";
  return {
    ...t,
    status: "berhenti",
    sisaMs: sisaMs(s, now),
    akhirPada: null,
    ditahan: (s.ditahan ?? 0) + 1,
    sesiTahan: (s.sesiTahan ?? 0) + (diSesi ? 1 : 0),
  };
}

/** Pindah ke langkah `i`. Jika `jalanPada` diisi, langkah itu langsung berjalan sejak waktu tersebut. */
function keLangkah(s: TimerState, langkah: Langkah[], i: number, jalanPada: number | null): TimerState {
  if (i >= langkah.length)
    return { ...s, i: langkah.length, status: "selesai", sisaMs: 0, akhirPada: null, segmenMulai: null, ekstraMenit: 0, jedaUlang: false };
  const ms = langkah[i].menit * MENIT;
  // Masuk ke sesi baru: sinyal sesi direset.
  const base =
    langkah[i].jenis === "sesi"
      ? { ...s, sesiTab: 0, sesiTahan: 0, ekstraMenit: 0, jedaUlang: false }
      : { ...s, ekstraMenit: 0, jedaUlang: false };
  return jalanPada === null
    ? { ...base, i, status: "siap", sisaMs: ms, akhirPada: null, segmenMulai: null }
    : catatMulai({ ...base, i, status: "jalan", sisaMs: ms, akhirPada: jalanPada + ms, segmenMulai: jalanPada }, langkah, jalanPada);
}

/** Sesi aktif dituntaskan pada waktu `t`: jeda berikutnya langsung berjalan. */
function tuntaskanPada(s: TimerState, langkah: Langkah[], t: number): TimerState {
  const l = langkah[s.i];
  if (!l || l.jenis !== "sesi") return s;
  const tutup = tutupSegmen(s, langkah, t);
  const next = { ...tutup, tuntas: s.tuntas.includes(l.no) ? s.tuntas : [...s.tuntas, l.no] };
  return keLangkah(next, langkah, s.i + 1, langkah[s.i + 1]?.jenis === "jeda" ? t : null);
}

/**
 * Terapkan semua langkah yang sudah habis sampai `now`.
 * Jeda yang habis berhenti di status "siap": sesi berikutnya menunggu pengguna menekan Mulai.
 */
export function sinkron(s: TimerState, langkah: Langkah[], now: number): { state: TimerState; events: TimerEvent[] } {
  const events: TimerEvent[] = [];
  let cur = s;
  while (cur.status === "jalan" && cur.akhirPada !== null && cur.akhirPada <= now) {
    const t = cur.akhirPada;
    const l = langkah[cur.i];
    if (!l) {
      cur = keLangkah(cur, langkah, langkah.length, null);
      break;
    }
    if (l.jenis === "sesi") {
      cur = tuntaskanPada(cur, langkah, t);
      events.push(cur.status === "selesai" ? "semua-selesai" : "sesi-habis");
    } else {
      cur = keLangkah({ ...cur, jedaDiambil: (cur.jedaDiambil ?? 0) + 1 }, langkah, cur.i + 1, null);
      events.push("jeda-habis");
    }
  }
  return { state: cur, events };
}

/** Pengguna menandai sesi aktif selesai lebih awal. */
export function tuntaskan(s: TimerState, langkah: Langkah[], now: number): TimerState {
  return tuntaskanPada(s, langkah, now);
}

/** Lewati langkah aktif. Sesi yang dilewati tidak diikuti jeda; jeda yang dilewati langsung memulai sesi. */
export function lewati(s: TimerState, langkah: Langkah[], now: number): TimerState {
  const l = langkah[s.i];
  if (!l) return s;
  const tutup = tutupSegmen(s, langkah, now);
  if (l.jenis === "jeda") return keLangkah({ ...tutup, jedaDilewati: [...(s.jedaDilewati ?? []), s.i] }, langkah, s.i + 1, now);
  const next = { ...tutup, dilewati: [...s.dilewati, l.no] };
  return keLangkah(next, langkah, langkah[s.i + 1]?.jenis === "jeda" ? s.i + 2 : s.i + 1, null);
}

/** Akhiri malam ini lebih awal. Bisa dilanjutkan lagi selama masih ada langkah. */
export function akhiri(s: TimerState, langkah: Langkah[], now: number): TimerState {
  const tutup = tutupSegmen(s, langkah, now);
  return { ...tutup, status: "selesai", sisaMs: sisaMs(s, now), akhirPada: null };
}

export function lanjutkan(s: TimerState, langkah: Langkah[]): TimerState {
  if (s.status !== "selesai" || s.i >= langkah.length) return s;
  return { ...s, status: "siap" };
}

/** Catat tab ditinggalkan, hanya saat sesi (bukan jeda) sedang berjalan. */
export function catatTinggalTab(s: TimerState, langkah: Langkah[]): TimerState {
  if (s.status !== "jalan" || langkah[s.i]?.jenis !== "sesi") return s;
  return { ...s, tinggalTab: (s.tinggalTab ?? 0) + 1, sesiTab: (s.sesiTab ?? 0) + 1 };
}

/** Panjang total langkah aktif dalam menit, termasuk tambahan jeda. */
export function menitLangkah(s: TimerState, langkah: Langkah[]): number {
  return (langkah[s.i]?.menit ?? 0) + (s.ekstraMenit ?? 0);
}

/** Tambah waktu pada jeda yang sedang aktif. */
export function tambahJeda(s: TimerState, langkah: Langkah[], menit: number): TimerState {
  if (langkah[s.i]?.jenis !== "jeda" || s.status === "selesai") return s;
  const ms = menit * MENIT;
  return {
    ...s,
    sisaMs: s.sisaMs + (s.status === "jalan" ? 0 : ms),
    akhirPada: s.status === "jalan" && s.akhirPada !== null ? s.akhirPada + ms : s.akhirPada,
    ekstraMenit: (s.ekstraMenit ?? 0) + menit,
    jedaDitambah: (s.jedaDitambah ?? 0) + menit,
  };
}

/** Jeda baru saja habis dan pengguna belum siap: kembali ke jeda itu dan langsung jalan `menit` menit lagi. */
export function jedaLagi(s: TimerState, langkah: Langkah[], menit: number, now: number): TimerState {
  const prev = langkah[s.i - 1];
  if (s.status !== "siap" || prev?.jenis !== "jeda") return s;
  const ms = menit * MENIT;
  return {
    ...s,
    i: s.i - 1,
    status: "jalan",
    sisaMs: ms,
    akhirPada: now + ms,
    segmenMulai: now,
    // Jeda yang diulang akan dihitung diambil lagi saat habis; kurangi satu supaya tidak dobel.
    jedaDiambil: Math.max(0, (s.jedaDiambil ?? 0) - 1),
    ekstraMenit: menit - prev.menit,
    jedaUlang: true,
    jedaDitambah: (s.jedaDitambah ?? 0) + menit,
  };
}

/** Tandai atau batalkan tanda kegiatan jeda pada langkah aktif. Membatalkan tanda juga menghapus penilaiannya. */
export function tandaiKegiatan(s: TimerState, jenis: string): TimerState {
  const key = `${s.i}:${jenis}`;
  const cur = s.kegiatanSelesai ?? [];
  if (!cur.includes(key)) return { ...s, kegiatanSelesai: [...cur, key] };
  const nilai = { ...s.nilaiKegiatan };
  delete nilai[key];
  return { ...s, kegiatanSelesai: cur.filter((k) => k !== key), nilaiKegiatan: nilai };
}

/** Nilai kegiatan jeda yang sudah ditandai. Pilihan yang sama ditekan lagi = batal menilai. */
export function nilaiKegiatan(s: TimerState, jenis: string, membantu: boolean): TimerState {
  const key = `${s.i}:${jenis}`;
  if (!(s.kegiatanSelesai ?? []).includes(key)) return s;
  const nilai = { ...s.nilaiKegiatan };
  if (nilai[key] === membantu) delete nilai[key];
  else nilai[key] = membantu;
  return { ...s, nilaiKegiatan: nilai };
}

/** Jeda yang benar-benar dijalani (sudah lewat atau sedang berjalan, tidak dilewati). */
export function jedaDijalani(s: TimerState, langkah: Langkah[]): number[] {
  const out: number[] = [];
  const batas = s.status === "selesai" ? Math.min(s.i, langkah.length) : s.i + 1;
  for (let k = 0; k < batas && k < langkah.length; k++) {
    if (langkah[k].jenis === "jeda" && !(s.jedaDilewati ?? []).includes(k)) out.push(k);
  }
  return out;
}

/** "HH:MM" dari epoch ms, memakai jam perangkat. */
export function jamDari(epoch: number): string {
  const d = new Date(epoch);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** Catatan per sesi. `asli` = langkah dari rencana awal, supaya sesi yang ditunda tetap tercatat. */
export function sesiAktual(s: TimerState, asli: Langkah[]): SesiAktual[] {
  const berlaku = langkahBerlaku(s, asli);
  return asli.flatMap((l) => {
    if (l.jenis !== "sesi") return [];
    const key = String(l.no);
    const baru = berlaku.find((b) => b.jenis === "sesi" && b.no === l.no);
    const mulaiPada = s.sesiMulai?.[key];
    const status: StatusSesi = s.tuntas.includes(l.no)
      ? "selesai"
      : s.dilewati.includes(l.no)
        ? "dilewati"
        : (s.ditundaUlang ?? []).includes(l.no)
          ? "ditunda"
          : mulaiPada !== undefined
            ? "dihentikan"
            : "belum";
    return [
      {
        no: l.no,
        tugas: l.tugas,
        rencanaMulai: l.mulai ?? null,
        mulaiAktual: mulaiPada === undefined ? null : jamDari(mulaiPada),
        menitRencana: l.menit,
        menitDisesuaikan: baru && baru.menit !== l.menit ? baru.menit : null,
        menitFokus: Math.round((s.sesiFokus?.[key] ?? 0) / MENIT),
        status,
      },
    ];
  });
}

/** Rekap satu malam. `asli` = langkah dari rencana awal. */
export function rekap(s: TimerState, asli: Langkah[]): Rekap {
  return {
    fokusMenit: Math.round((s.fokusMs ?? 0) / MENIT),
    sesiTuntas: s.tuntas.length,
    sesiTotal: asli.filter((l) => l.jenis === "sesi").length,
    jedaDiambil: s.jedaDiambil ?? 0,
    kaliDitahan: s.ditahan ?? 0,
    kaliTinggalTab: s.tinggalTab ?? 0,
    sesi: sesiAktual(s, asli),
  };
}

/** Menit yang masih tersisa untuk seluruh rencana, dihitung dari langkah aktif. */
export function sisaRencanaMenit(s: TimerState, langkah: Langkah[], now: number): number {
  if (s.i >= langkah.length) return 0;
  let ms = sisaMs(s, now);
  for (let k = s.i + 1; k < langkah.length; k++) ms += langkah[k].menit * MENIT;
  return Math.ceil(ms / MENIT);
}

export function formatJam(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const d = total % 60;
  return `${String(m).padStart(2, "0")}:${String(d).padStart(2, "0")}`;
}

export function bacaTimer(raw: string | null, langkah: Langkah[]): TimerState {
  if (!raw) return awal(langkah);
  try {
    const s = JSON.parse(raw) as TimerState;
    if (s?.v !== 1 || typeof s.i !== "number" || !Array.isArray(s.tuntas) || !Array.isArray(s.dilewati)) return awal(langkah);
    if (s.revisi !== undefined && !Array.isArray(s.revisi)) return awal(langkah);
    if (s.i > langkahBerlaku(s, langkah).length) return awal(langkah);
    return s;
  } catch {
    return awal(langkah);
  }
}

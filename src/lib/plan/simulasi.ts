import type { FatigueLevel } from "@/lib/fatigue";
import { fromMin, onTimeline, toMin } from "@/lib/time";
import { jadwalkan } from "./fallback";
import type { Rencana } from "./schema";
import { cocokTugas, keTerbaca, type TugasDaftar } from "./tugas";

// Kapasitas dan simulasi "bagaimana kalau". Memakai penjadwal yang sama dengan server (jadwalkan),
// jadi hasil simulasi sama dengan jadwal yang nanti disusun. Tanpa AI, dihitung di perangkat.

export type Ringkasan = {
  /** Tugas yang seluruh perkiraannya masuk jadwal. */
  muat: number;
  total: number;
  menitBelajar: number;
  /** Jam sesi terakhir selesai, "HH:MM". Null kalau tidak ada sesi. */
  selesai: string | null;
  tidakMuat: { judul: string; terjadwal: number; butuh: number }[];
};

export type KonteksSimulasi = {
  hariIni: string;
  jamSekarang: string;
  level: FatigueLevel;
  batasSesi: number;
  alasanBatas?: string;
  sesiPenuh?: boolean;
};

const namaDasar = (s: string) => s.replace(/\s*\(lanjutan\)$/, "");

export function ringkas(daftar: TugasDaftar[], r: Rencana, jamSekarang: string): Ringkasan {
  const nowMin = toMin(jamSekarang);
  const tidakMuat: Ringkasan["tidakMuat"] = [];
  let muat = 0;
  for (const t of daftar) {
    const terjadwal = r.sesi.filter((s) => cocokTugas(namaDasar(s.tugas), t.judul)).reduce((a, s) => a + s.durasi_menit, 0);
    if (terjadwal >= t.estimasiMenit) muat++;
    else tidakMuat.push({ judul: t.judul, terjadwal, butuh: t.estimasiMenit });
  }
  const akhir = r.sesi.reduce((a, s) => Math.max(a, onTimeline(s.mulai, nowMin) + s.durasi_menit), -1);
  return {
    muat,
    total: daftar.length,
    menitBelajar: r.sesi.reduce((a, s) => a + s.durasi_menit, 0),
    selesai: akhir < 0 ? null : fromMin(akhir),
    tidakMuat,
  };
}

export function simulasikan(k: KonteksSimulasi, daftar: TugasDaftar[], jamBerhenti: string, modeCukup: boolean): Ringkasan {
  const r = jadwalkan({
    cerita: "",
    hariIni: k.hariIni,
    jamSekarang: k.jamSekarang,
    jamBerhenti,
    level: k.level,
    batasSesi: k.batasSesi,
    modeCukup,
    daftar: keTerbaca(daftar, k.hariIni, toMin(k.jamSekarang)),
    alasanBatas: k.alasanBatas,
    sesiPenuh: k.sesiPenuh,
  });
  return ringkas(daftar, r, k.jamSekarang);
}

export type OpsiSimulasi = {
  id: "awal" | "malam" | "cukup";
  label: string;
  jamBerhenti: string;
  modeCukup: boolean;
  hasil: Ringkasan;
  /** Perubahan waktu tidur dalam menit dibanding pilihan sekarang (positif = tidur lebih lama). */
  tidur: number;
};

/**
 * Tiga pilihan pembanding: berhenti 30 menit lebih awal, 30 menit lebih malam (paling lambat 03.00),
 * dan mode cukup dibalik. Pilihan yang tidak mungkin (lebih awal dari 20 menit dari sekarang) tidak ditawarkan.
 */
export function opsiSimulasi(k: KonteksSimulasi, daftar: TugasDaftar[], jamBerhenti: string, modeCukup: boolean): OpsiSimulasi[] {
  const nowMin = toMin(k.jamSekarang);
  const stop = onTimeline(jamBerhenti, nowMin);
  const out: OpsiSimulasi[] = [];
  if (stop - 30 >= nowMin + 20) {
    const j = fromMin(stop - 30);
    out.push({ id: "awal", label: "Berhenti 30 menit lebih awal", jamBerhenti: j, modeCukup, hasil: simulasikan(k, daftar, j, modeCukup), tidur: 30 });
  }
  if (stop + 30 <= 27 * 60) {
    const j = fromMin(stop + 30);
    out.push({ id: "malam", label: "Berhenti 30 menit lebih malam", jamBerhenti: j, modeCukup, hasil: simulasikan(k, daftar, j, modeCukup), tidur: -30 });
  }
  out.push({
    id: "cukup",
    label: modeCukup ? "Matikan mode cukup" : "Nyalakan mode cukup",
    jamBerhenti,
    modeCukup: !modeCukup,
    hasil: simulasikan(k, daftar, jamBerhenti, !modeCukup),
    tidur: 0,
  });
  return out;
}

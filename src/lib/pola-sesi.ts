// Pengamatan dari catatan per sesi (timer). Aturan tetap, angka asli, jumlah sampel selalu disebut.
// Ini korelasi di data minggu ini, bukan sebab-akibat.

import { z } from "zod";
import type { Pola } from "./pola";
import { TIME_RE, idTime, toMin } from "./time";
import type { SesiAktual } from "./plan/timer";

const SesiAktualSchema = z.object({
  no: z.number().int().min(1),
  tugas: z.string().max(160),
  rencanaMulai: z.string().regex(TIME_RE).nullable(),
  mulaiAktual: z.string().regex(TIME_RE).nullable(),
  menitRencana: z.number().int().min(0).max(600),
  menitDisesuaikan: z.number().int().min(0).max(600).nullable(),
  menitFokus: z.number().int().min(0).max(600),
  status: z.enum(["selesai", "dihentikan", "dilewati", "ditunda", "belum"]),
});

export const DaftarSesiSchema = z.array(SesiAktualSchema).max(24);

/** Baca kolom JSON `rekap_sesi.sesi`. Data lama atau rusak = null. */
export function bacaSesi(json: unknown): SesiAktual[] | null {
  const r = DaftarSesiSchema.safeParse(json);
  return r.success ? r.data : null;
}

export type MalamSesi = { tanggal: string; sesi: SesiAktual[] };

/** Minimal sesi yang sudah dimulai sebelum pengamatan apa pun ditampilkan. */
export const MIN_SESI = 4;
const MIN_KELOMPOK = 3;
const MIN_SELISIH = 0.2;

/** Menit di garis waktu malam: jam sebelum 12.00 dianggap sudah lewat tengah malam. */
const menitMalam = (hhmm: string) => {
  const m = toMin(hhmm);
  return m < 12 * 60 ? m + 1440 : m;
};

const dimulai = (s: SesiAktual) => s.mulaiAktual !== null;

export function jumlahSesiDimulai(malam: MalamSesi[]): number {
  return malam.reduce((a, m) => a + m.sesi.filter(dimulai).length, 0);
}

export function bacaPolaSesi(malam: MalamSesi[]): Pola[] {
  const semua = malam.flatMap((m) => m.sesi);
  const mulai = semua.filter(dimulai);
  if (mulai.length < MIN_SESI) return [];
  const out: Pola[] = [];

  // 1. Jam mulai dan sesi yang tuntas. Batas dicoba berurutan, dipakai batas pertama yang punya cukup sampel.
  for (const batas of [21 * 60, 20 * 60, 22 * 60]) {
    const awal = mulai.filter((s) => menitMalam(s.mulaiAktual!) < batas);
    const akhir = mulai.filter((s) => menitMalam(s.mulaiAktual!) >= batas);
    if (awal.length < MIN_KELOMPOK || akhir.length < MIN_KELOMPOK) continue;
    const ta = awal.filter((s) => s.status === "selesai").length;
    const tb = akhir.filter((s) => s.status === "selesai").length;
    const selisih = ta / awal.length - tb / akhir.length;
    const jam = idTime(`${String(batas / 60).padStart(2, "0")}:00`);
    if (Math.abs(selisih) >= MIN_SELISIH) {
      out.push({
        nada: "info",
        judul:
          selisih > 0
            ? `Sesi yang dimulai sebelum ${jam} lebih sering tuntas`
            : `Sesi yang dimulai setelah ${jam} lebih sering tuntas`,
        isi:
          selisih > 0
            ? `${ta} dari ${awal.length} sesi sebelum ${jam} tuntas, dibanding ${tb} dari ${akhir.length} sesi sesudahnya. Kalau bisa, mulai lebih awal.`
            : `${tb} dari ${akhir.length} sesi setelah ${jam} tuntas, dibanding ${ta} dari ${awal.length} sesi sebelumnya. Jam berhenti tetap sama.`,
        aturan: `Dari ${mulai.length} sesi yang dimulai dalam 7 hari. Ini pengamatan dari datamu, bukan sebab-akibat.`,
      });
    }
    break;
  }

  // 2. Rencana dibanding waktu fokus untuk sesi yang tuntas.
  const tuntas = semua.filter((s) => s.status === "selesai" && s.menitFokus > 0);
  if (tuntas.length >= MIN_SESI) {
    const rata = Math.round(
      tuntas.reduce((a, s) => a + ((s.menitDisesuaikan ?? s.menitRencana) - s.menitFokus), 0) / tuntas.length,
    );
    if (rata >= 5) {
      out.push({
        nada: "info",
        judul: `Sesi yang tuntas rata-rata selesai ${rata} menit lebih cepat`,
        isi: "Estimasi tugasmu cenderung terlalu panjang. Sisa waktunya bisa dipakai untuk jeda atau tidur lebih awal.",
        aturan: `Dari ${tuntas.length} sesi tuntas. Dihitung dari waktu timer berjalan dibanding panjang sesi di rencana.`,
      });
    } else if (rata <= 2) {
      out.push({
        nada: "baik",
        judul: "Panjang sesi sesuai rencana",
        isi: "Sesi yang tuntas memakai waktu yang hampir sama dengan rencananya.",
        aturan: `Dari ${tuntas.length} sesi tuntas, selisih rata-rata ${rata} menit.`,
      });
    }
  }

  // 3. Sesi terakhir yang sering tidak tuntas.
  const malamPanjang = malam.filter((m) => m.sesi.length >= 2 && m.sesi.some(dimulai));
  const gagalAkhir = malamPanjang.filter((m) => m.sesi[m.sesi.length - 1].status !== "selesai").length;
  if (malamPanjang.length >= 3 && gagalAkhir >= 2) {
    out.push({
      nada: "perhatian",
      judul: `Sesi terakhir tidak tuntas pada ${gagalAkhir} dari ${malamPanjang.length} malam`,
      isi: "Taruh tugas yang paling penting di sesi pertama. Mode Cukup untuk malam ini juga mengurangi jumlah sesi.",
      aturan: `Dari ${malamPanjang.length} malam dengan 2 sesi atau lebih. Ditunda, dilewati, dan dihentikan dihitung tidak tuntas.`,
    });
  }

  return out;
}

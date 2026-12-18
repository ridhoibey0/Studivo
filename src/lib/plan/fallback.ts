import { BREAK_MIN, LEVEL_STYLE, type FatigueLevel } from "@/lib/fatigue";
import { fromMin, idTime, onTimeline, roundUpTo, toMin } from "@/lib/time";
import { bacaTugas, type TugasTerbaca } from "./parse";
import { urutkanTugas } from "./tugas";
import type { Ditunda, Rencana, Sesi } from "./schema";

// Penjadwal utama, tanpa AI: tugas yang didahulukan pengguna dulu, lalu tenggat terdekat,
// dipecah sesuai batas durasi, diberi jeda, lalu dipotong di jam berhenti. Hasilnya selalu sama untuk
// masukan yang sama. AI hanya menulis ulang alasannya (lihat penjelas.ts).

const SESI_MINIMAL = 15;

export function jadwalkan(opts: {
  cerita: string;
  hariIni: string;
  jamSekarang: string;
  jamBerhenti: string;
  level: FatigueLevel;
  batasSesi: number;
  modeCukup: boolean;
  /** Daftar tugas yang sudah dicek pengguna. Kalau ada, cerita tidak dibaca ulang. */
  daftar?: TugasTerbaca[];
  /** Alasan batas sesi kalau berbeda dari bawaan jenis rencana, misalnya dari umpan balik. */
  alasanBatas?: string;
  /** Pakai panjang sesi penuh, tidak dibagi rata jadi lebih pendek (umpan balik "terlalu pendek"). */
  sesiPenuh?: boolean;
}): Rencana {
  const nowMin = toMin(opts.jamSekarang);
  const stop = onTimeline(opts.jamBerhenti, nowMin);
  const tugas = urutkanTugas(opts.daftar ?? bacaTugas(opts.cerita, opts.hariIni, nowMin));
  const alasanBatas = opts.alasanBatas ?? `di ${LEVEL_STYLE[opts.level].judul.toLowerCase()}`;

  const sesi: Sesi[] = [];
  const ditunda: Ditunda[] = [];
  let cursor = roundUpTo(nowMin + 5, 5);
  let urutan = 0;

  for (const t of tugas) {
    if (opts.modeCukup && (t.menitKeTenggat === null || t.menitKeTenggat > 24 * 60)) {
      ditunda.push({
        tugas: t.judul,
        alasan:
          t.menitKeTenggat === null
            ? "Mode cukup menyala, dan tugas ini belum punya tenggat."
            : `Mode cukup menyala. ${kapital(t.tenggatLabel)}, lebih dari 24 jam lagi.`,
      });
      continue;
    }

    // Bagi rata: 60 menit dengan batas 25 → 3 × 20, bukan 25 + 25 + 10.
    const jumlahSesi = Math.ceil(t.estimasiMenit / opts.batasSesi);
    const per = opts.sesiPenuh ? opts.batasSesi : Math.min(opts.batasSesi, roundUpTo(t.estimasiMenit / jumlahSesi, 5));
    let sisa = t.estimasiMenit;
    let bagian = 0;
    while (sisa > 0) {
      const ruang = stop - cursor;
      if (ruang < SESI_MINIMAL) break;
      const durasi = Math.min(per, sisa, ruang);
      if (durasi < SESI_MINIMAL && sisa > durasi) break;
      sesi.push({
        tugas: bagian === 0 ? t.judul : `${t.judul} (lanjutan)`,
        mulai: fromMin(cursor),
        durasi_menit: durasi,
        alasan:
          bagian > 0
            ? `Dipecah karena satu sesi dibatasi ${opts.batasSesi} menit ${alasanBatas}.`
            : t.dahulukan
              ? `Kamu menandainya untuk didahulukan. ${kapital(t.tenggatLabel)}.`
              : urutan === 0
                ? t.menitKeTenggat === null
                  ? "Dikerjakan pertama. Belum ada tugas yang punya tenggat, jadi urutannya ikut daftarmu."
                  : `Dikerjakan pertama karena ${t.tenggatLabel}, paling dekat di antara tugasmu.`
                : `Dikerjakan setelah tugas yang tenggatnya lebih dekat. ${kapital(t.tenggatLabel)}.`,
      });
      cursor += durasi + BREAK_MIN[opts.level];
      sisa -= durasi;
      bagian++;
    }
    if (bagian > 0) urutan++;

    if (sisa > 0) {
      ditunda.push({
        tugas: bagian === 0 ? t.judul : `${t.judul} (sisa ±${sisa} menit)`,
        alasan: `Waktunya tidak cukup sebelum jam berhenti ${idTime(opts.jamBerhenti)}. ${kapital(t.tenggatLabel)}.`,
      });
    }
  }

  const pesan =
    sesi.length === 0
      ? "Waktunya tidak cukup untuk satu sesi malam ini. Tugasnya bisa disusun lagi besok."
      : opts.level === "tinggi"
        ? "Kerjakan yang paling mendesak dulu, lalu berhenti tepat waktu."
        : "Tugas diurutkan dari tenggat terdekat.";

  return { sesi, ditunda, pesan };
}

function kapital(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

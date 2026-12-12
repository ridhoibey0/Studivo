import { BREAK_MIN, LEVEL_STYLE, type FatigueLevel } from "@/lib/fatigue";
import { fromMin, idTime, onTimeline, roundUpTo, toMin } from "@/lib/time";
import { bacaTugas } from "./parse";
import type { Ditunda, Rencana, Sesi } from "./schema";

// Rencana cadangan (PRD): tugas diurutkan dari tenggat terdekat,
// dipecah sesuai batas durasi, lalu dipotong di jam berhenti.

const SESI_MINIMAL = 15;

export function rencanaCadangan(opts: {
  cerita: string;
  hariIni: string;
  jamSekarang: string;
  jamBerhenti: string;
  level: FatigueLevel;
  batasSesi: number;
  modeCukup: boolean;
}): Rencana {
  const nowMin = toMin(opts.jamSekarang);
  const stop = onTimeline(opts.jamBerhenti, nowMin);
  const tugas = bacaTugas(opts.cerita, opts.hariIni, nowMin).sort(
    (a, b) => (a.menitKeTenggat ?? Infinity) - (b.menitKeTenggat ?? Infinity),
  );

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
            ? "Mode cukup aktif, dan tenggatnya tidak disebutkan."
            : `Mode cukup aktif. ${kapital(t.tenggatLabel)}, lebih dari 24 jam lagi.`,
      });
      continue;
    }

    // Bagi rata: 60 menit dengan batas 25 → 3 × 20, bukan 25 + 25 + 10.
    const jumlahSesi = Math.ceil(t.estimasiMenit / opts.batasSesi);
    const per = Math.min(opts.batasSesi, roundUpTo(t.estimasiMenit / jumlahSesi, 5));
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
            ? `Dipecah karena satu sesi dibatasi ${opts.batasSesi} menit di ${LEVEL_STYLE[opts.level].judul.toLowerCase()}.`
            : urutan === 0
              ? `Didahulukan karena ${t.tenggatLabel}, paling dekat di antara tugasmu.`
              : `Dikerjakan setelah tugas yang tenggatnya lebih dekat; ${t.tenggatLabel}.`,
      });
      cursor += durasi + BREAK_MIN[opts.level];
      sisa -= durasi;
      bagian++;
    }
    if (bagian > 0) urutan++;

    if (sisa > 0) {
      ditunda.push({
        tugas: bagian === 0 ? t.judul : `${t.judul} (sisa ±${sisa} menit)`,
        alasan: `Tidak muat sebelum jam berhenti ${idTime(opts.jamBerhenti)}; ${t.tenggatLabel}.`,
      });
    }
  }

  const pesan =
    sesi.length === 0
      ? "Tidak ada sesi yang muat malam ini. Istirahat dulu, lalu susun ulang besok."
      : opts.level === "tinggi"
        ? "Kerjakan yang paling mendesak dulu, lalu berhenti tepat waktu."
        : "Tugas diurutkan dari tenggat terdekat.";

  return { sesi, ditunda, pesan };
}

function kapital(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

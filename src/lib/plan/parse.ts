import { addDays, formatTanggal, idTime, weekday } from "@/lib/time";

// Pembaca cerita tugas sederhana, tanpa AI. Dipakai oleh rencana cadangan
// untuk mengurutkan tugas dari tenggat terdekat. Sengaja dibuat sederhana
// dan bisa dijelaskan: satu kalimat = satu tugas, tenggat dari kata kunci.

export type TugasTerbaca = {
  judul: string;
  /** Menit dari sekarang sampai tenggat. Null jika tenggat tidak disebut. */
  menitKeTenggat: number | null;
  /** Kalimat pendek tentang tenggat, untuk alasan. */
  tenggatLabel: string;
  estimasiMenit: number;
  /** Tenggat dalam bentuk pasti (YYYY-MM-DD dan HH:MM), supaya bisa dibawa ke malam lain. */
  tenggatTanggal: string | null;
  tenggatJam: string | null;
  /** Dikerjakan lebih dulu dari urutan tenggat. */
  dahulukan?: boolean;
};

const HARI_ID = ["minggu", "senin", "selasa", "rabu", "kamis", "jumat", "sabtu"];
const BULAN_ID = ["jan", "feb", "mar", "apr", "mei", "jun", "jul", "agu", "sep", "okt", "nov", "des"];
const DEFAULT_ESTIMASI = 60;

/** Pisah per kalimat. Titik di antara angka (23.59) tidak dianggap akhir kalimat. */
export function splitKalimat(cerita: string): string[] {
  return cerita
    .split(/\n|;|(?<!\d)\.(?!\d)|\.(?=\s|$)/)
    .map((s) => s.replace(/^[\s,\-–•*\d.)]+/, "").trim())
    .filter((s) => s.length >= 3);
}

function jamDari(teks: string): number | null {
  const m = teks.match(/(?:jam|pukul)\s*(\d{1,2})(?:[.:](\d{2}))?/) ?? teks.match(/\b(\d{1,2})[.:](\d{2})\b/);
  if (!m) return null;
  let h = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  if (h > 23 || min > 59) return null;
  if (/\b(malam|sore)\b/.test(teks) && h < 12) h += 12;
  return h * 60 + min;
}

function estimasiDari(teks: string): number {
  const jam = teks.match(/(\d+(?:[.,]\d)?)\s*jam\b(?!\s*\d)/);
  // "jam 8" adalah waktu, bukan durasi; durasi ditulis "2 jam".
  if (jam && !/(?:jam|pukul)\s*\d/.test(jam[0])) return Math.round(Number(jam[1].replace(",", ".")) * 60);
  const menit = teks.match(/(\d+)\s*menit/);
  if (menit) return Number(menit[1]);
  return DEFAULT_ESTIMASI;
}

/** Buang keterangan tenggat dari judul: "Kuis Statistika besok jam 8" → "Kuis Statistika". */
function bersihkanJudul(kalimat: string): string {
  const pola = new RegExp(
    String.raw`\s*,?\s*(?:yang\s+)?(?:harus\s+)?(?:untuk|dikumpulkan|dikumpul|dikirim|deadline|tenggat(?:nya)?|sebelum|paling lambat)?\s*\b(?:besok|lusa|hari ini|malam ini|nanti|minggu depan|${HARI_ID.join("|")}|tanggal|tgl|jam|pukul)\b.*$`,
    "i",
  );
  const bersih = kalimat.replace(pola, "").trim();
  return bersih.length >= 3 ? bersih.charAt(0).toUpperCase() + bersih.slice(1) : kalimat;
}

/** "hari ini", "besok", "lusa", atau "Senin, 15 Des". */
export function labelHari(selisihHari: number, tanggal: string): string {
  if (selisihHari === 0) return "hari ini";
  if (selisihHari === 1) return "besok";
  if (selisihHari === 2) return "lusa";
  return formatTanggal(tanggal);
}

export function bacaTugas(cerita: string, hariIni: string, nowMin: number): TugasTerbaca[] {
  return splitKalimat(cerita)
    .slice(0, 12)
    .map((kalimat) => {
      const t = kalimat.toLowerCase();
      let hariTambah: number | null = null;

      if (/\b(malam ini|hari ini|nanti|sekarang)\b/.test(t)) hariTambah = 0;
      else if (/\blusa\b/.test(t)) hariTambah = 2;
      else if (/\bbesok\b/.test(t)) hariTambah = 1;
      else if (/\bminggu depan\b/.test(t)) hariTambah = 7;
      else {
        const hari = HARI_ID.findIndex((h) => new RegExp(`\\b${h}\\b`).test(t));
        if (hari >= 0) {
          let selisih = (hari - weekday(hariIni) + 7) % 7;
          if (selisih === 0 || /\bdepan\b/.test(t)) selisih = selisih === 0 ? 7 : selisih;
          hariTambah = selisih;
        } else {
          const tgl = t.match(/\b(?:tanggal|tgl)?\s*(\d{1,2})\s+(jan|feb|mar|apr|mei|jun|jul|agu|sep|okt|nov|des)\w*/);
          if (tgl) {
            const [y] = hariIni.split("-").map(Number);
            const bulan = BULAN_ID.indexOf(tgl[2]);
            let target = `${y}-${String(bulan + 1).padStart(2, "0")}-${String(Number(tgl[1])).padStart(2, "0")}`;
            if (target < hariIni) target = `${y + 1}${target.slice(4)}`;
            hariTambah = Math.round(
              (Date.parse(`${target}T00:00:00Z`) - Date.parse(`${hariIni}T00:00:00Z`)) / 86_400_000,
            );
          }
        }
      }

      const jam = jamDari(t);
      let menitKeTenggat: number | null = null;
      let tenggatLabel = "tenggatnya tidak disebutkan";
      let tenggatTanggal: string | null = null;
      let tenggatJam: string | null = null;
      if (hariTambah !== null) {
        const pagi = /\bpagi\b/.test(t) ? 8 * 60 : null;
        const jamTenggat = jam ?? pagi ?? 23 * 60 + 59;
        menitKeTenggat = hariTambah * 1440 + jamTenggat - nowMin;
        const hh = `${String(Math.floor(jamTenggat / 60)).padStart(2, "0")}:${String(jamTenggat % 60).padStart(2, "0")}`;
        tenggatTanggal = addDays(hariIni, hariTambah);
        tenggatJam = hh;
        tenggatLabel = `tenggat ${labelHari(hariTambah, tenggatTanggal)} ${idTime(hh)}`;
      }

      const judul = bersihkanJudul(kalimat);
      return {
        judul: judul.length > 80 ? `${judul.slice(0, 77)}…` : judul,
        menitKeTenggat,
        tenggatLabel,
        estimasiMenit: Math.min(Math.max(estimasiDari(t), 15), 240),
        tenggatTanggal,
        tenggatJam,
      };
    });
}

// "Pola minggu ini": pengamatan berbasis aturan dari data 7 hari terakhir.
// Setiap pengamatan memakai angka asli dan menyebut aturannya. Bukan diagnosis, bukan skor gabungan.

import { slowdownPct, THRESHOLDS, type FatigueLevel } from "./fatigue";
import { addDays } from "./time";

export type PolaCheckin = {
  tanggal: string; // YYYY-MM-DD
  jamTidur: number;
  stres: number;
  medianReaksiMs: number | null;
  tingkatLelah: FatigueLevel;
};

export type PolaRekap = { kaliTinggalTab: number; sesiTuntas: number; sesiTotal: number };

export type Pola = {
  nada: "perhatian" | "baik" | "info";
  judul: string;
  isi: string;
  /** Aturan yang dipakai, ditampilkan kecil supaya pengguna tahu dari mana angkanya. */
  aturan: string;
};

const MIN_CHECKIN = 3;

/** Jumlah hari rencana paling ringan berturut-turut yang berakhir di check-in terakhir (tanggal harus bersambung). */
function tinggiBeruntun(rows: PolaCheckin[]): number {
  let n = 0;
  for (let k = rows.length - 1; k >= 0; k--) {
    const r = rows[k];
    if (r.tingkatLelah !== "tinggi") break;
    if (k < rows.length - 1 && addDays(r.tanggal, 1) !== rows[k + 1].tanggal) break;
    n++;
  }
  return n;
}

export function bacaPola(rows: PolaCheckin[], baseline: number | null, rekap: PolaRekap[]): Pola[] {
  const n = rows.length;
  if (n < MIN_CHECKIN) {
    return [
      {
        nada: "info",
        judul: "Pola mulai terbaca setelah 3 check-in",
        isi: `Baru ${n} check-in dalam 7 hari ini. Satu hari belum cukup untuk melihat kebiasaan.`,
        aturan: "Butuh minimal 3 check-in dalam 7 hari.",
      },
    ];
  }

  const out: Pola[] = [];

  const beruntun = tinggiBeruntun(rows);
  if (beruntun >= 2) {
    out.push({
      nada: "perhatian",
      judul: `Rencana paling ringan ${beruntun} hari berturut-turut`,
      isi: "Malam ini, pilih jam berhenti lebih awal dan pakai mode Cukup untuk malam ini.",
      aturan: "Dihitung dari check-in pada hari-hari yang bersambung.",
    });
  }

  // Tanda lelah yang paling sering muncul.
  const faktor = [
    {
      kunci: "tidur",
      jumlah: rows.filter((r) => r.jamTidur < THRESHOLDS.sleepHours).length,
      teks: (k: number) => `Tidur di bawah ${THRESHOLDS.sleepHours} jam pada ${k} dari ${n} malam`,
      saran: "Jam berhenti yang lebih awal memberi ruang tidur lebih panjang.",
      aturan: `Tidur kurang dari ${THRESHOLDS.sleepHours} jam = 1 tanda lelah.`,
    },
    {
      kunci: "stres",
      jumlah: rows.filter((r) => r.stres >= THRESHOLDS.stress).length,
      teks: (k: number) => `Stres di angka ${THRESHOLDS.stress} atau 5 pada ${k} dari ${n} hari`,
      saran: "Pecah tugas besar jadi sesi pendek supaya tidak terasa menumpuk.",
      aturan: `Stres ${THRESHOLDS.stress} atau 5 = 1 tanda lelah.`,
    },
    {
      kunci: "reaksi",
      jumlah:
        baseline === null
          ? 0
          : rows.filter((r) => (slowdownPct(r.medianReaksiMs, baseline) ?? 0) >= THRESHOLDS.reactionSlowdownPct).length,
      teks: (k: number) => `Reaksi ${THRESHOLDS.reactionSlowdownPct}% lebih lambat dari biasanya pada ${k} dari ${n} hari`,
      saran: "Reaksi yang melambat sering muncul bersama tidur yang pendek.",
      aturan: `Reaksi biasamu ${baseline ?? "-"} ms; ${THRESHOLDS.reactionSlowdownPct}% lebih lambat = 1 tanda lelah.`,
    },
  ]
    .filter((f) => f.jumlah >= 2)
    .sort((a, b) => b.jumlah - a.jumlah);

  for (const f of faktor.slice(0, 2)) {
    out.push({ nada: "perhatian", judul: f.teks(f.jumlah), isi: f.saran, aturan: f.aturan });
  }

  // Dari timer: tab ditinggal saat sesi berjalan.
  const malamTimer = rekap.filter((r) => r.sesiTotal > 0);
  if (malamTimer.length > 0) {
    const tab = malamTimer.reduce((a, r) => a + r.kaliTinggalTab, 0);
    const rata = Math.round((tab / malamTimer.length) * 10) / 10;
    if (rata >= 2) {
      out.push({
        nada: "info",
        judul: `Rata-rata ${String(rata).replace(".", ",")} kali meninggalkan tab per malam`,
        isi: "Tutup tab lain dan jauhkan ponsel sebelum menekan Mulai sesi.",
        aturan: `Dari ${malamTimer.length} malam yang memakai timer. Hanya dihitung saat sesi berjalan, bukan saat jeda.`,
      });
    }
  }

  // Kabar baik: 3 check-in terakhir tanpa rencana paling ringan.
  const tigaTerakhir = rows.slice(-3);
  if (out.length === 0 || (beruntun === 0 && tigaTerakhir.every((r) => r.tingkatLelah !== "tinggi"))) {
    if (tigaTerakhir.every((r) => r.tingkatLelah !== "tinggi")) {
      out.push({
        nada: "baik",
        judul: "Tiga check-in terakhir tanpa rencana paling ringan",
        isi: "Pertahankan jam berhenti yang sama seperti malam-malam itu.",
        aturan: "Dilihat dari 3 check-in paling baru.",
      });
    }
  }

  if (out.length === 0) {
    out.push({
      nada: "info",
      judul: "Belum ada pola yang menonjol",
      isi: "Tidak ada tanda lelah yang muncul dua kali atau lebih minggu ini.",
      aturan: "Tanda lelah dihitung menonjol jika muncul minimal 2 kali dalam 7 hari.",
    });
  }

  return out.slice(0, 4);
}

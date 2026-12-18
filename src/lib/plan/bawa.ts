import { toMin } from "@/lib/time";
import type { SesiAktual } from "./timer";
import { cocokTugas, dariCerita, menitKeTenggat, type TugasDaftar } from "./tugas";
import type { Rencana } from "./schema";

// Tugas yang belum selesai dari malam sebelumnya: yang ditunda di rencana, yang ditunda saat
// jadwal disesuaikan, dan sesi yang tidak tuntas. Ditawarkan lagi di malam berikutnya
// supaya tidak hilang. Aturan tetap, tanpa AI.

export type TugasTertunda = TugasDaftar & {
  /** Dari mana tugas ini: ditunda di rencana, sesinya tidak tuntas, atau dari daftar tugas tersimpan (Kalender). */
  sumber: "ditunda" | "belum tuntas" | "daftar";
  /** Tenggat sudah lewat. Tetap ditampilkan, tapi tidak dicentang otomatis. */
  lewat: boolean;
};

export type MalamSebelumnya = {
  /** Tanggal check-in rencana itu, YYYY-MM-DD. */
  tanggal: string;
  /** Jam saat rencana disusun, HH:MM. */
  jamSusun: string;
  cerita: string;
  rencana: Rencana;
  /** Daftar tugas yang dicek pengguna. Rencana lama belum punya ini. */
  tugas: TugasDaftar[] | null;
  /** Ditunda saat jadwal disesuaikan di timer. */
  ditundaPenyesuaian: { tugas: string }[];
  /** Catatan per sesi dari timer. Null kalau timer tidak dipakai. */
  sesi: SesiAktual[] | null;
};

const BELUM_TUNTAS = new Set(["dihentikan", "dilewati", "ditunda", "belum"]);

/** Buang tambahan dari nama sesi: "(lanjutan)", "(sisa ±30 menit)". */
function namaDasar(nama: string): string {
  return nama.replace(/\s*\((?:lanjutan|sisa[^)]*)\)\s*$/i, "").trim();
}

function sisaDariNama(nama: string): number | null {
  const m = nama.match(/sisa\s*±?\s*(\d+)\s*menit/i);
  return m ? Number(m[1]) : null;
}

const bulat5 = (n: number) => Math.min(240, Math.max(15, Math.round(n / 5) * 5));

export function tugasTertunda(malam: MalamSebelumnya, hariIni: string, jamSekarang: string): TugasTertunda[] {
  const daftar = malam.tugas ?? dariCerita(malam.cerita, malam.tanggal, malam.jamSusun);
  const nowMin = toMin(jamSekarang);

  // Kumpulkan nama tugas dan menit yang belum dikerjakan.
  const calon: { nama: string; menit: number | null; sumber: TugasTertunda["sumber"] }[] = [];
  for (const d of malam.rencana.ditunda) calon.push({ nama: d.tugas, menit: sisaDariNama(d.tugas), sumber: "ditunda" });
  // Catatan sesi dari timer sudah memuat sesi yang ditunda saat penyesuaian, lengkap dengan menitnya.
  if (!malam.sesi) for (const d of malam.ditundaPenyesuaian) calon.push({ nama: d.tugas, menit: null, sumber: "ditunda" });
  for (const s of malam.sesi ?? []) {
    if (!BELUM_TUNTAS.has(s.status)) continue;
    const target = s.menitDisesuaikan ?? s.menitRencana;
    const menit = s.status === "dihentikan" ? Math.max(0, target - s.menitFokus) : target;
    if (menit > 0) calon.push({ nama: s.tugas, menit, sumber: s.status === "ditunda" ? "ditunda" : "belum tuntas" });
  }

  const hasil = new Map<string, TugasTertunda>();
  for (const c of calon) {
    const dasar = namaDasar(c.nama);
    const cocok = daftar.find((t) => cocokTugas(dasar, t.judul));
    const judul = cocok?.judul ?? dasar;
    const kunci = judul.toLowerCase();
    const menit = c.menit ?? cocok?.estimasiMenit ?? 60;
    const ada = hasil.get(kunci);
    if (ada) {
      ada.estimasiMenit += menit;
      if (c.sumber === "belum tuntas") ada.sumber = "belum tuntas";
      continue;
    }
    const tenggat = cocok?.tenggat ?? null;
    const sisa = menitKeTenggat({ tenggat }, hariIni, nowMin);
    hasil.set(kunci, {
      judul,
      tenggat,
      estimasiMenit: menit,
      dahulukan: false,
      sumber: c.sumber,
      lewat: sisa !== null && sisa < 0,
    });
  }

  return [...hasil.values()]
    .map((t) => ({ ...t, estimasiMenit: bulat5(t.estimasiMenit) }))
    .sort((a, b) => Number(a.lewat) - Number(b.lewat) || (menitKeTenggat(a, hariIni, nowMin) ?? Infinity) - (menitKeTenggat(b, hariIni, nowMin) ?? Infinity));
}

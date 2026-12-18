import { addDays, toMin, weekday } from "@/lib/time";
import type { TugasTertunda } from "./bawa";
import type { Sesi } from "./schema";
import type { SesiAktual, StatusSesi } from "./timer";
import { cocokTugas, menitKeTenggat, type TugasDaftar } from "./tugas";

// Tugas yang tersimpan lintas malam (tabel `tugas`). Fungsi murni, tanpa AI dan tanpa database,
// supaya aturannya bisa dites: kapan tugas dibuat, kapan dianggap selesai, kapan ditawarkan lagi.

export type TugasRow = {
  id: string;
  judul: string;
  tenggatTanggal: string | null;
  tenggatJam: string | null;
  estimasiMenit: number;
  sisaMenit: number;
  dahulukan: boolean;
  status: "aktif" | "selesai";
  tanggalRencana: string | null;
};

export type DataTugas = Omit<TugasRow, "id" | "status">;

const bulat5 = (n: number) => Math.min(300, Math.max(5, Math.round(n / 5) * 5));

export function tenggatDari(row: Pick<TugasRow, "tenggatTanggal" | "tenggatJam">): TugasDaftar["tenggat"] {
  return row.tenggatTanggal && row.tenggatJam ? { tanggal: row.tenggatTanggal, jam: row.tenggatJam } : null;
}

/** Baris tersimpan yang dimaksud oleh nama tugas: nama sama persis dulu, lalu nama yang mirip. */
export function cariBaris<T extends Pick<TugasRow, "judul">>(judul: string, rows: T[]): T | undefined {
  const kecil = judul.trim().toLowerCase();
  return rows.find((r) => r.judul.trim().toLowerCase() === kecil) ?? rows.find((r) => cocokTugas(judul, r.judul));
}

/**
 * Saat rencana disimpan: tugas di daftar yang sudah tersimpan dan masih aktif diperbarui,
 * sisanya dibuat baru. Sisa menit = perkiraan di daftar malam ini.
 */
export function sinkronDariDaftar(daftar: TugasDaftar[], rows: TugasRow[], tanggal: string) {
  const bebas = rows.filter((r) => r.status === "aktif");
  const ubah: { id: string; data: Partial<DataTugas> }[] = [];
  const buat: DataTugas[] = [];
  for (const t of daftar) {
    const data = {
      judul: t.judul,
      tenggatTanggal: t.tenggat?.tanggal ?? null,
      tenggatJam: t.tenggat?.jam ?? null,
      sisaMenit: t.estimasiMenit,
      dahulukan: t.dahulukan,
      tanggalRencana: tanggal,
    };
    const row = cariBaris(t.judul, bebas);
    if (row) {
      bebas.splice(bebas.indexOf(row), 1);
      ubah.push({ id: row.id, data: { ...data, estimasiMenit: Math.max(row.estimasiMenit, t.estimasiMenit) } });
    } else {
      buat.push({ ...data, estimasiMenit: t.estimasiMenit });
    }
  }
  return { ubah, buat };
}

/**
 * Saat malam selesai: tugas yang dijadwalkan malam itu dan tidak tersisa di `tertunda` dianggap selesai.
 * Yang tersisa memakai menit sisanya. Tugas yang sudah ditandai selesai tidak dibuka lagi.
 */
export function statusSetelahMalam(rows: TugasRow[], tertunda: TugasTertunda[], tanggal: string) {
  return rows
    .filter((r) => r.status === "aktif" && r.tanggalRencana === tanggal)
    .map((r) => {
      const sisa = tertunda.find((t) => cocokTugas(r.judul, t.judul));
      return sisa
        ? { id: r.id, status: "aktif" as const, sisaMenit: sisa.estimasiMenit }
        : { id: r.id, status: "selesai" as const, sisaMenit: 0 };
    });
}

/**
 * Tugas yang ditawarkan di halaman rencana: sisa dari malam sebelumnya (bawa.ts), ditambah tugas
 * tersimpan yang masih aktif tetapi tidak dijadwalkan malam itu, misalnya yang ditambah dari Kalender.
 * Tugas yang sudah ditandai selesai di Kalender tidak ditawarkan lagi.
 */
export function gabungTertunda(
  dariMalam: TugasTertunda[],
  rows: TugasRow[],
  malamLalu: string | null,
  hariIni: string,
  jamSekarang: string,
): TugasTertunda[] {
  const nowMin = toMin(jamSekarang);
  const aktif = rows.filter((r) => r.status === "aktif");
  const selesai = rows.filter((r) => r.status === "selesai");
  const tetap = dariMalam.filter((t) => cariBaris(t.judul, aktif) || !cariBaris(t.judul, selesai));
  const tambahan = rows
    .filter(
      (r) =>
        r.status === "aktif" &&
        r.tanggalRencana !== hariIni &&
        (r.tanggalRencana === null || malamLalu === null || r.tanggalRencana < malamLalu) &&
        !tetap.some((t) => cocokTugas(t.judul, r.judul)),
    )
    .map((r): TugasTertunda => {
      const tenggat = tenggatDari(r);
      const sisa = menitKeTenggat({ tenggat }, hariIni, nowMin);
      return {
        judul: r.judul,
        tenggat,
        estimasiMenit: bulat5(r.sisaMenit),
        dahulukan: r.dahulukan,
        sumber: "daftar",
        lewat: sisa !== null && sisa < 0,
      };
    });
  const kunci = (t: TugasTertunda) => menitKeTenggat(t, hariIni, nowMin) ?? Infinity;
  return [...tetap, ...tambahan].sort((a, b) => Number(a.lewat) - Number(b.lewat) || kunci(a) - kunci(b));
}

/** Tugas dari daftar tersimpan dicentang otomatis hanya bila tenggatnya 3 hari ke depan atau kurang. */
export function dicentangAwal(t: TugasTertunda, hariIni: string, jamSekarang: string): boolean {
  if (t.lewat) return false;
  if (t.sumber !== "daftar") return true;
  const sisa = menitKeTenggat(t, hariIni, toMin(jamSekarang));
  return sisa !== null && sisa <= 3 * 1440;
}

// ---------- Kalender ----------

/** Senin dari minggu yang memuat `tanggal`. */
export function seninDari(tanggal: string): string {
  return addDays(tanggal, -((weekday(tanggal) + 6) % 7));
}

export type SesiKalender = { mulai: string; durasi: number; tugas: string; status: StatusSesi | null };
export type TenggatKalender = { id: string; judul: string; jam: string; status: TugasRow["status"]; sisaMenit: number };

export type HariKalender = {
  tanggal: string;
  hariIni: boolean;
  /** Hari yang sudah lewat. */
  lalu: boolean;
  /** Jam berhenti: dari rencana hari itu, atau dari Pengaturan untuk hari ini dan ke depan. */
  jamBerhenti: string | null;
  dariRencana: boolean;
  sesi: SesiKalender[];
  tenggat: TenggatKalender[];
};

export type RencanaKalender = { tanggal: string; jamBerhenti: string; sesi: Sesi[]; aktual: SesiAktual[] | null };

export function susunMinggu(
  senin: string,
  hariIni: string,
  rencana: RencanaKalender[],
  tugas: (TugasRow & { id: string })[],
  jamBerhentiBawaan: string | null,
): HariKalender[] {
  return Array.from({ length: 7 }, (_, i) => {
    const tanggal = addDays(senin, i);
    const r = rencana.find((x) => x.tanggal === tanggal);
    return {
      tanggal,
      hariIni: tanggal === hariIni,
      lalu: tanggal < hariIni,
      jamBerhenti: r ? r.jamBerhenti : tanggal >= hariIni ? jamBerhentiBawaan : null,
      dariRencana: !!r,
      sesi: (r?.sesi ?? []).map((s, n) => ({
        mulai: s.mulai,
        durasi: s.durasi_menit,
        tugas: s.tugas,
        status: r?.aktual?.find((a) => a.no === n + 1)?.status ?? null,
      })),
      tenggat: tugas
        .filter((t) => t.tenggatTanggal === tanggal)
        .sort((a, b) => (a.tenggatJam ?? "").localeCompare(b.tenggatJam ?? ""))
        .map((t) => ({ id: t.id, judul: t.judul, jam: t.tenggatJam ?? "23:59", status: t.status, sisaMenit: t.sisaMenit })),
    };
  });
}

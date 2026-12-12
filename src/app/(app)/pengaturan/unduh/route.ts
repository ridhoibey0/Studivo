import { getExportRows, getToday } from "@/lib/dal";
import { bacaSesi } from "@/lib/pola-sesi";
import { bacaHasil } from "@/lib/plan/hasil";

// Unduhan CSV berisi semua data milik pengguna yang sedang login.
// Satu baris per hari check-in, digabung dengan rencana terakhir hari itu.

const KOLOM = [
  "tanggal",
  "jam_tidur",
  "stres_1_5",
  "jam_layar",
  "median_reaksi_ms",
  "percobaan_lambat",
  "baseline_ms",
  "poin_lelah",
  "tingkat_lelah",
  "jam_berhenti",
  "mode_cukup",
  "sumber_rencana",
  "jumlah_sesi",
  "sesi_ditunda",
  "fokus_menit",
  "sesi_tuntas",
  "jeda_diambil",
  "tab_ditinggal",
  "rincian_sesi",
  "jadwal_disesuaikan",
  "rencana_membantu",
  "catatan",
  "data_contoh",
];

function sel(v: unknown): string {
  if (v === null || v === undefined) return "";
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const yaTidak = (b: boolean | null | undefined) => (b === null || b === undefined ? "" : b ? "ya" : "tidak");

export async function GET() {
  const today = await getToday();
  const rows = await getExportRows();

  const baris = rows.map((c) => {
    const p = c.plans[0];
    const hasil = p ? bacaHasil(p.hasil) : null;
    return [
      c.tanggal,
      c.jamTidur,
      c.stres,
      c.jamLayar,
      c.medianReaksiMs,
      c.jumlahLambat,
      c.baselineMs,
      c.poin,
      c.tingkatLelah,
      p?.jamBerhenti,
      p ? yaTidak(p.modeCukup) : "",
      p?.sumber,
      hasil?.rencana.sesi.length,
      hasil?.rencana.ditunda.length,
      p?.rekap?.fokusMenit,
      p?.rekap?.sesiTuntas,
      p?.rekap?.jedaDiambil,
      p?.rekap?.kaliTinggalTab,
      (bacaSesi(p?.rekap?.sesi) ?? [])
        .map((x) => `${x.no}. ${x.tugas}: ${x.status}, fokus ${x.menitFokus}/${x.menitDisesuaikan ?? x.menitRencana} mnt${x.mulaiAktual ? `, mulai ${x.mulaiAktual}` : ""}`)
        .join("; "),
      hasil ? hasil.penyesuaian.length : "",
      yaTidak(p?.feedback?.membantu),
      p?.feedback?.catatan,
      yaTidak(c.dataContoh),
    ]
      .map(sel)
      .join(",");
  });

  // BOM supaya Excel membaca UTF-8 dengan benar.
  const csv = "﻿" + [KOLOM.join(","), ...baris].join("\r\n") + "\r\n";
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="studivo-data-${today}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

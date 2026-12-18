import { getToday, getTugasSaya } from "@/lib/dal";

// Unduhan CSV daftar tugas tersimpan milik pengguna yang login (Kalender).

const KOLOM = ["judul", "tenggat_tanggal", "tenggat_jam", "estimasi_menit", "sisa_menit", "didahulukan", "status", "malam_terakhir_dijadwalkan", "data_contoh"];

function sel(v: unknown): string {
  if (v === null || v === undefined) return "";
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET() {
  const today = await getToday();
  const rows = await getTugasSaya();
  const baris = rows.map((t) =>
    [t.judul, t.tenggatTanggal, t.tenggatJam, t.estimasiMenit, t.sisaMenit, t.dahulukan ? "ya" : "tidak", t.status, t.tanggalRencana, t.dataContoh ? "ya" : "tidak"]
      .map(sel)
      .join(","),
  );
  // BOM supaya Excel membaca UTF-8 dengan benar.
  const csv = "﻿" + [KOLOM.join(","), ...baris].join("\r\n") + "\r\n";
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="studivo-tugas-${today}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

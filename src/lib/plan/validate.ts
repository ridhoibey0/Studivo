import { MIN_BREAK_MIN } from "@/lib/fatigue";
import { idTime, onTimeline, toMin } from "@/lib/time";
import { RencanaSchema, type Rencana } from "./schema";

// Pemeriksaan server sebelum rencana ditampilkan (PRD, 5 aturan):
// 1. Bentuk JSON sesuai skema (Zod)
// 2. Durasi positif dan tidak melewati batas tingkat lelah
// 3. Sesi tidak saling bertabrakan (dan ada jeda minimal 5 menit)
// 4. Semua sesi selesai sebelum jam berhenti, termasuk lewat tengah malam
// 5. Tiap sesi dan tiap tugas yang ditunda punya alasan (dijamin skema)

export type CheckContext = {
  batasSesi: number;
  jamSekarang: string;
  jamBerhenti: string;
};

export type CheckResult = { ok: true; rencana: Rencana } | { ok: false; masalah: string[] };

export function checkRencana(input: unknown, ctx: CheckContext): CheckResult {
  const parsed = RencanaSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, masalah: parsed.error.issues.slice(0, 5).map((i) => `${i.path.join(".")}: ${i.message}`) };
  }
  const rencana = parsed.data;
  const masalah: string[] = [];
  const anchor = toMin(ctx.jamSekarang);
  const stop = onTimeline(ctx.jamBerhenti, anchor);

  const sesi = rencana.sesi
    .map((s) => ({ ...s, start: onTimeline(s.mulai, anchor) }))
    .sort((a, b) => a.start - b.start);

  sesi.forEach((s, i) => {
    const label = `Sesi "${s.tugas}"`;
    if (s.durasi_menit <= 0) masalah.push(`${label}: durasi harus lebih dari 0 menit.`);
    if (s.durasi_menit > ctx.batasSesi)
      masalah.push(`${label}: ${s.durasi_menit} menit melewati batas ${ctx.batasSesi} menit.`);
    if (s.start < anchor - 5) masalah.push(`${label}: mulai ${idTime(s.mulai)}, sudah lewat dari jam sekarang. Susun ulang rencananya.`);
    const end = s.start + s.durasi_menit;
    if (end > stop) masalah.push(`${label}: selesai setelah jam berhenti ${idTime(ctx.jamBerhenti)}. Kurangi durasinya atau tunda sesinya.`);
    const next = sesi[i + 1];
    if (next) {
      if (next.start < end) masalah.push(`${label} bertabrakan dengan sesi berikutnya.`);
      else if (next.start - end < MIN_BREAK_MIN)
        masalah.push(`${label}: jeda ke sesi berikutnya kurang dari ${MIN_BREAK_MIN} menit.`);
    }
  });

  if (masalah.length) return { ok: false, masalah };
  // Kembalikan dengan urutan waktu yang benar.
  return {
    ok: true,
    rencana: { ...rencana, sesi: sesi.map((s) => ({ tugas: s.tugas, mulai: s.mulai, durasi_menit: s.durasi_menit, alasan: s.alasan })) },
  };
}

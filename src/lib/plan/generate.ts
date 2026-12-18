import "server-only";
import { GeminiHttpError, panggilGemini } from "@/lib/ai/gemini";
import { BREAK_MIN, SESSION_LIMIT_MIN, type FatigueLevel } from "@/lib/fatigue";
import { HARI, toMin, weekday } from "@/lib/time";
import { jadwalkan } from "./fallback";
import { faktaJadwal, gabungPenjelasan, type KonteksPenjelas } from "./penjelas";
import { SYSTEM_PROMPT, buildUserPrompt } from "./prompt";
import type { DrafRencana } from "./schema";
import { keTerbaca, lengkapiTugas, type TugasDaftar } from "./tugas";
import type { Penyesuaian } from "./umpan";
import { checkRencana } from "./validate";

// Alur: jadwalkan() menghitung jadwal dengan aturan tetap → checkRencana memeriksanya →
// Gemini menulis alasan dan ringkasan untuk jadwal itu.
// Kalau AI gagal atau terlalu lama, jadwalnya tetap sama; hanya alasannya memakai kalimat dari aturan.

const ATTEMPT_TIMEOUT_MS = 20000;
const TOTAL_BUDGET_MS = 45000;

type Input = {
  cerita: string;
  hariIni: string;
  jamSekarang: string;
  jamBerhenti: string;
  level: FatigueLevel;
  modeCukup: boolean;
  /** Daftar tugas yang sudah dicek pengguna. */
  daftar: TugasDaftar[];
  /** Penyesuaian dari umpan balik malam sebelumnya, kalau pengguna memakainya. */
  adaptasi: Penyesuaian | null;
};

export async function susunRencana(input: Input): Promise<DrafRencana> {
  // Validasi selalu memakai batas jenis rencana. Penyesuaian hanya bisa membuat sesi lebih pendek.
  const batasSesi = SESSION_LIMIT_MIN[input.level];
  const targetSesi = Math.min(batasSesi, input.adaptasi?.targetSesi ?? batasSesi);
  const ctx = { batasSesi, jamSekarang: input.jamSekarang, jamBerhenti: input.jamBerhenti };
  const base = {
    jamBerhenti: input.jamBerhenti,
    jamSekarang: input.jamSekarang,
    modeCukup: input.modeCukup,
    ceritaTugas: input.cerita,
    batasSesi,
    tugas: input.daftar,
    dariUmpan: input.adaptasi?.alasan ?? null,
  };

  const hitung = jadwalkan({
    ...input,
    batasSesi: targetSesi,
    daftar: keTerbaca(input.daftar, input.hariIni, toMin(input.jamSekarang)),
    alasanBatas: input.adaptasi?.alasanBatas ?? undefined,
    sesiPenuh: input.adaptasi?.sesiPenuh,
  });
  const cek = checkRencana(hitung, ctx);
  if (!cek.ok) {
    // Tidak seharusnya terjadi; jika terjadi, tampilkan rencana kosong yang aman.
    console.error("[rencana] jadwal tidak lolos pemeriksaan", cek.masalah);
    return {
      ...base,
      sumber: "cadangan",
      alasanCadangan: "Jadwal belum bisa dihitung.",
      rencana: { sesi: [], ditunda: [], pesan: "Rencana belum bisa disusun. Coba ganti jam berhenti, lalu susun ulang." },
    };
  }
  const jadwal = lengkapiTugas(cek.rencana, input.daftar).rencana;
  if (jadwal.sesi.length === 0 && jadwal.ditunda.length === 0)
    return { ...base, rencana: jadwal, sumber: "cadangan", alasanCadangan: "Tidak ada sesi atau tugas ditunda yang perlu dijelaskan AI." };

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return { ...base, rencana: jadwal, sumber: "cadangan", alasanCadangan: "AI belum diaktifkan di server ini." };

  const konteks: KonteksPenjelas = {
    jamSekarang: input.jamSekarang,
    jamBerhenti: input.jamBerhenti,
    batasSesi: targetSesi,
    jedaMenit: BREAK_MIN[input.level],
  };
  const fakta = faktaJadwal(jadwal);
  let alasanCadangan = "AI sedang tidak bisa dihubungi.";
  const started = Date.now();
  for (let attempt = 1; attempt <= 2; attempt++) {
    const sisa = TOTAL_BUDGET_MS - (Date.now() - started);
    if (sisa < 2500) {
      alasanCadangan = "AI terlalu lama menjawab.";
      break;
    }
    try {
      const raw = await panggilGemini(
        [
          { role: "system", content: SYSTEM_PROMPT },
          {
            role: "user",
            content: buildUserPrompt({
              level: input.level,
              batasSesi: konteks.batasSesi,
              jedaMenit: konteks.jedaMenit,
              jamSekarang: input.jamSekarang,
              jamBerhenti: input.jamBerhenti,
              namaHari: HARI[weekday(input.hariIni)],
              hariIni: input.hariIni,
              sesi: fakta.sesi,
              ditunda: fakta.ditunda,
            }),
          },
        ],
        { maxTokens: 800, timeoutMs: Math.min(ATTEMPT_TIMEOUT_MS, sisa), temperature: 0.3, label: "rencana" },
      );
      const hasil = gabungPenjelasan(jadwal, raw, konteks);
      if (hasil && hasil.dariAI > 0) {
        if (hasil.ditolak) console.warn("[rencana] sebagian alasan AI diganti alasan aturan", { ditolak: hasil.ditolak });
        return { ...base, rencana: hasil.rencana, sumber: "ai" };
      }
      alasanCadangan = "Penjelasan dari AI tidak cocok dengan jadwal.";
      console.warn("[rencana] penjelasan AI ditolak", { attempt });
    } catch (err) {
      const aborted = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
      alasanCadangan = aborted ? "AI terlalu lama menjawab." : "AI sedang tidak bisa dihubungi.";
      console.warn("[rencana] panggilan Gemini gagal", {
        attempt,
        ...(err instanceof GeminiHttpError
          ? { status: err.status, model: err.model, detail: err.message }
          : { sebab: err instanceof Error ? err.name : "UnknownError" }),
      });
      if (attempt < 2 && err instanceof GeminiHttpError && (err.status === 429 || err.status >= 500))
        await new Promise((resolve) => setTimeout(resolve, 700));
    }
  }
  return { ...base, rencana: jadwal, sumber: "cadangan", alasanCadangan };
}

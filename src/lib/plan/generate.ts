import "server-only";
import { SESSION_LIMIT_MIN, type FatigueLevel } from "@/lib/fatigue";
import { HARI, weekday } from "@/lib/time";
import { rencanaCadangan } from "./fallback";
import { SYSTEM_PROMPT, buildUserPrompt } from "./prompt";
import type { DrafRencana } from "./schema";
import { checkRencana } from "./validate";

// Alur: panggil AI (SumoPod, format OpenAI) → periksa → (gagal) satu kali coba ulang
// → (gagal) rencana cadangan. Batas waktu dijaga supaya rencana muncul dalam ±10 detik.

const ATTEMPT_TIMEOUT_MS = 6500;
const TOTAL_BUDGET_MS = 9000;

type Input = {
  cerita: string;
  hariIni: string;
  jamSekarang: string;
  jamBerhenti: string;
  level: FatigueLevel;
  modeCukup: boolean;
};

export async function susunRencana(input: Input): Promise<DrafRencana> {
  const batasSesi = SESSION_LIMIT_MIN[input.level];
  const ctx = { batasSesi, jamSekarang: input.jamSekarang, jamBerhenti: input.jamBerhenti };
  const base = {
    jamBerhenti: input.jamBerhenti,
    jamSekarang: input.jamSekarang,
    modeCukup: input.modeCukup,
    ceritaTugas: input.cerita,
    batasSesi,
  };

  const apiKey = process.env.SUMOPOD_API_KEY;
  let alasanCadangan = "Kunci API AI belum diatur di server.";

  if (apiKey) {
    const started = Date.now();
    let jsonMode = true;
    for (let attempt = 1; attempt <= 2; attempt++) {
      const sisa = TOTAL_BUDGET_MS - (Date.now() - started);
      if (sisa < 2500) {
        alasanCadangan = "AI terlalu lama menjawab.";
        break;
      }
      try {
        const raw = await panggilAI(apiKey, input, batasSesi, Math.min(ATTEMPT_TIMEOUT_MS, sisa), jsonMode);
        const hasil = checkRencana(raw, ctx);
        if (hasil.ok) return { ...base, rencana: hasil.rencana, sumber: "ai" };
        alasanCadangan = `Hasil AI tidak lolos pemeriksaan: ${hasil.masalah[0]}`;
        console.warn("[rencana] hasil AI ditolak", { attempt, masalah: hasil.masalah });
      } catch (err) {
        if (err instanceof HttpError && err.status === 400) jsonMode = false; // model mungkin tidak mendukung JSON mode
        const aborted = err instanceof Error && err.name === "AbortError";
        alasanCadangan = aborted ? "AI terlalu lama menjawab." : "AI sedang tidak bisa dihubungi.";
        console.warn("[rencana] panggilan AI gagal", { attempt, err: String(err) });
      }
    }
  }

  const cadangan = rencanaCadangan({ ...input, batasSesi });
  const cek = checkRencana(cadangan, ctx);
  if (!cek.ok) {
    // Tidak seharusnya terjadi; jika terjadi, tampilkan rencana kosong yang aman.
    console.error("[rencana] rencana cadangan tidak lolos", cek.masalah);
    return {
      ...base,
      sumber: "cadangan",
      alasanCadangan,
      rencana: { sesi: [], ditunda: [], pesan: "Rencana belum bisa disusun. Coba ubah jam berhenti." },
    };
  }
  return { ...base, rencana: cek.rencana, sumber: "cadangan", alasanCadangan };
}

class HttpError extends Error {
  constructor(public status: number, body: string) {
    super(`HTTP ${status}: ${body.slice(0, 200)}`);
  }
}

async function panggilAI(
  apiKey: string,
  input: Input,
  batasSesi: number,
  timeoutMs: number,
  jsonMode: boolean,
): Promise<unknown> {
  const baseUrl = (process.env.SUMOPOD_BASE_URL || "https://ai.sumopod.com/v1").replace(/\/$/, "");
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    signal: AbortSignal.timeout(timeoutMs),
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: process.env.SUMOPOD_MODEL || "gpt-4o-mini",
      temperature: 0.2,
      max_tokens: 1500,
      ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: buildUserPrompt({
            level: input.level,
            batasSesi,
            jamSekarang: input.jamSekarang,
            jamBerhenti: input.jamBerhenti,
            modeCukup: input.modeCukup,
            hariIni: input.hariIni,
            namaHari: HARI[weekday(input.hariIni)],
            cerita: input.cerita,
          }),
        },
      ],
    }),
  });
  if (!res.ok) throw new HttpError(res.status, await res.text());
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const text = data.choices?.[0]?.message?.content ?? "";
  // Beberapa model membungkus JSON dengan ```json … ```; buang pembungkusnya.
  const json = text.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, "");
  return JSON.parse(json);
}

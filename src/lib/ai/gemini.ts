import "server-only";
import { bacaBalasanGemini, buatPermintaanGemini, type OpsiGemini, type PesanGemini } from "./gemini-core";

export class AIError extends Error {}

export class GeminiHttpError extends Error {
  constructor(public status: number, public model: string, detail: string) {
    super(`Gemini HTTP ${status}: ${detail}`);
  }
}

type Opsi = OpsiGemini & { timeoutMs: number; label: string };

export async function panggilGemini(messages: PesanGemini[], opts: Opsi): Promise<unknown> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new AIError("AI belum diatur di server.");

  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    signal: AbortSignal.timeout(opts.timeoutMs),
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify(buatPermintaanGemini(messages, opts, model)),
  });
  if (!res.ok) {
    const body = await res.text();
    let detail = `HTTP ${res.status}`;
    try {
      const parsed: unknown = JSON.parse(body);
      if (
        typeof parsed === "object" &&
        parsed !== null &&
        "error" in parsed &&
        typeof parsed.error === "object" &&
        parsed.error !== null &&
        "message" in parsed.error &&
        typeof parsed.error.message === "string"
      )
        detail = parsed.error.message;
    } catch {
      detail = `HTTP ${res.status}`;
    }
    throw new GeminiHttpError(res.status, model, detail.replace(apiKey, "[REDACTED]").replace(/\s+/g, " ").slice(0, 180));
  }
  return bacaBalasanGemini(await res.json());
}

/**
 * Kirim percakapan dan periksa balasannya dengan `terima`. Balasan yang ditolak dicoba sekali lagi.
 * Melempar AIError berisi kalimat untuk pengguna kalau kunci tidak ada, waktu habis, atau dua balasan gagal.
 */
export async function panggilJSON<T>(
  messages: PesanGemini[],
  terima: (raw: unknown) => T | null,
  opts: Opsi,
): Promise<T> {
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const hasil = terima(await panggilGemini(messages, opts));
      if (hasil !== null) return hasil;
      console.warn(`[${opts.label}] balasan Gemini ditolak`, { percobaan: attempt });
    } catch (err) {
      const habis = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
      const providerError = err instanceof GeminiHttpError ? { status: err.status, model: err.model, detail: err.message } : undefined;
      console.warn(`[${opts.label}] panggilan Gemini gagal`, {
        percobaan: attempt,
        ...(providerError ?? { sebab: err instanceof Error ? err.name : "UnknownError" }),
      });
      if (err instanceof AIError) throw err;
      if (habis && attempt === 2) throw new AIError("AI terlalu lama menjawab.");
      if (
        attempt < 2 &&
        (habis || (err instanceof GeminiHttpError && (err.status === 429 || err.status >= 500)))
      )
        await new Promise((resolve) => setTimeout(resolve, 700));
    }
  }
  throw new AIError("AI sedang tidak bisa menjawab.");
}
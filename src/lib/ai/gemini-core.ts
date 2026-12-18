export type PesanGemini = { role: "system" | "user" | "assistant"; content: string };
export type OpsiGemini = { maxTokens: number; temperature?: number };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isTextPart(value: unknown): value is Record<string, unknown> & { text: string } {
  return isRecord(value) && typeof value.text === "string" && value.thought !== true;
}

export function buatPermintaanGemini(messages: PesanGemini[], opts: OpsiGemini, model: string) {
  const system = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
  return {
    ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
    contents: messages
      .filter((m) => m.role !== "system")
      .map((m) => ({
        role: m.role === "assistant" ? ("model" as const) : ("user" as const),
        parts: [{ text: m.content }],
      })),
    generationConfig: {
      ...(/^gemini-[34]/.test(model) ? { thinkingConfig: { thinkingLevel: "LOW" } } : {}),
      temperature: opts.temperature ?? 0.2,
      maxOutputTokens: opts.maxTokens,
      responseMimeType: "application/json",
    },
  };
}

export function bacaBalasanGemini(raw: unknown): unknown {
  if (!isRecord(raw) || !Array.isArray(raw.candidates)) throw new Error("Gemini mengembalikan jawaban kosong.");
  const candidate = raw.candidates[0];
  if (!isRecord(candidate) || !isRecord(candidate.content) || !Array.isArray(candidate.content.parts))
    throw new Error("Gemini mengembalikan jawaban kosong.");

  const text = candidate.content.parts
    .filter(isTextPart)
    .map((part) => part.text)
    .join("")
    .replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, "");
  if (!text) throw new Error("Gemini mengembalikan jawaban kosong.");
  return JSON.parse(text);
}

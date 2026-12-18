import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { bacaBalasanGemini, buatPermintaanGemini } from "./gemini-core";

describe("format Gemini", () => {
  it("memisahkan instruksi sistem dan memetakan giliran asisten ke model", () => {
    assert.deepEqual(
      buatPermintaanGemini(
        [
          { role: "system", content: "Jawab JSON." },
          { role: "user", content: "Tugas hari ini" },
          { role: "assistant", content: '{"ok":true}' },
        ],
        { maxTokens: 500, temperature: 0.3 },
        "gemini-3.8-flash",
      ),
      {
        systemInstruction: { parts: [{ text: "Jawab JSON." }] },
        contents: [
          { role: "user", parts: [{ text: "Tugas hari ini" }] },
          { role: "model", parts: [{ text: '{"ok":true}' }] },
        ],
        generationConfig: {
          thinkingConfig: { thinkingLevel: "LOW" },
          temperature: 0.3,
          maxOutputTokens: 500,
          responseMimeType: "application/json",
        },
      },
    );
  });

  it("membaca JSON dari teks jawaban dan mengabaikan bagian thought", () => {
    assert.deepEqual(
      bacaBalasanGemini({
        candidates: [{ content: { parts: [{ text: "jangan tampilkan", thought: true }, { text: '```json\n{"ok":true}\n```' }] } }],
      }),
      { ok: true },
    );
  });

  it("menolak jawaban tanpa bagian teks", () => {
    assert.throws(() => bacaBalasanGemini({ candidates: [] }), /jawaban kosong/);
  });
});

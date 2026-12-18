import "server-only";
import { AIError, panggilJSON } from "@/lib/ai/gemini";
import { SYSTEM_ASISTEN, bacaBalasanAI, faktaAsisten, type Jawaban, type KonteksAsisten } from "./asisten";

export type Pesan = { peran: "kamu" | "asisten"; teks: string };

/**
 * Kirim percakapan ke AI. Hasilnya Jawaban yang sudah diperiksa,
 * atau string sebab kegagalan yang ditampilkan ke pengguna.
 */
export async function tanyaAsisten(k: KonteksAsisten, riwayat: Pesan[], pesan: string): Promise<Jawaban | string> {
  const fakta = faktaAsisten(k);
  const teksPengguna = [...riwayat.filter((m) => m.peran === "kamu").map((m) => m.teks), pesan].join(" ");
  try {
    return await panggilJSON(
      [
        { role: "system", content: SYSTEM_ASISTEN },
        { role: "user", content: `<data>\n${fakta}\n</data>` },
        { role: "assistant", content: '{"balasan":"Oke, aku sudah membaca datamu.","usulan":[],"buka":null}' },
        ...riwayat.map((m) => ({ role: m.peran === "kamu" ? ("user" as const) : ("assistant" as const), content: m.teks })),
        { role: "user", content: pesan },
      ],
      (raw) => bacaBalasanAI(raw, k, fakta, teksPengguna),
      { maxTokens: 750, timeoutMs: 20000, temperature: 0.4, label: "asisten" },
    );
  } catch (err) {
    return err instanceof AIError ? err.message : "AI sedang tidak bisa menjawab.";
  }
}

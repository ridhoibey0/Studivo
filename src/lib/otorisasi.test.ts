import { strict as assert } from "node:assert";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

// Pemeriksaan statis aturan PRD: "Setiap query memakai user_id dari sesi login lewat satu fungsi pembantu".
// Database tidak punya Row Level Security, jadi aturan ini dijaga di kode.

const ROOT = join(process.cwd(), "src");
const semuaFile = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return n === "generated" ? [] : semuaFile(p);
    return /\.(ts|tsx)$/.test(n) && !n.endsWith(".test.ts") ? [p] : [];
  });

describe("isolasi data antar pengguna", () => {
  it("setiap query di dal.ts difilter pengguna dari sesi", () => {
    const src = readFileSync(join(ROOT, "lib", "dal.ts"), "utf8");
    const panggilan = [...src.matchAll(/prisma\.(\w+)\.(\w+)\(/g)];
    assert.ok(panggilan.length > 5);
    for (const m of panggilan) {
      const args = src.slice(m.index!, m.index! + 400);
      assert.ok(
        /whereUser\(/.test(args) || /where: \{ id: userId \}/.test(args),
        `prisma.${m[1]}.${m[2]} di dal.ts tidak memakai whereUser`,
      );
    }
  });

  it("file yang memakai prisma mengambil identitas dari sesi (dal.ts)", () => {
    // Pengecualian: daftar dan masuk mencari akun lewat email karena sesi belum ada.
    const sebelumLogin = join(ROOT, "app", "masuk", "actions.ts");
    for (const f of semuaFile(join(ROOT, "app"))) {
      if (f === sebelumLogin) continue;
      const src = readFileSync(f, "utf8");
      if (!/from "@\/lib\/db"/.test(src)) continue;
      assert.match(src, /from "@\/lib\/dal"/, `${f} memakai prisma tanpa dal.ts`);
    }
  });

  it("komponen klien tidak mengimpor database atau kunci API", () => {
    for (const f of semuaFile(ROOT)) {
      const src = readFileSync(f, "utf8");
      if (!/^["']use client["']/.test(src)) continue;
      assert.doesNotMatch(src, /from "@\/lib\/(db|dal|session)"/, `${f} komponen klien mengimpor modul server`);
      assert.doesNotMatch(src, /SUMOPOD_API_KEY|process\.env\.(?!NEXT_PUBLIC_)/, `${f} membaca env server`);
    }
  });

  it("prompt AI tidak memuat nama atau email pengguna", () => {
    const src = readFileSync(join(ROOT, "lib", "plan", "prompt.ts"), "utf8");
    assert.doesNotMatch(src, /\.nama\b|\.email\b/);
  });
});

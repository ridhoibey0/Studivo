import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { rencanaCadangan } from "./fallback";
import { checkRencana } from "./validate";

const ctx = { batasSesi: 35, jamSekarang: "20:00", jamBerhenti: "22:30" };
const sesi = (tugas: string, mulai: string, durasi_menit: number) => ({ tugas, mulai, durasi_menit, alasan: "Tenggat paling dekat." });

describe("checkRencana: lima aturan", () => {
  it("rencana yang benar lolos dan diurutkan menurut jam", () => {
    const r = checkRencana({ sesi: [sesi("B", "21:00", 30), sesi("A", "20:10", 35)], ditunda: [], pesan: "" }, ctx);
    assert.ok(r.ok);
    assert.deepEqual(r.rencana.sesi.map((s) => s.tugas), ["A", "B"]);
  });
  it("1. bentuk JSON salah ditolak", () => {
    assert.equal(checkRencana({ sesi: "bukan array" }, ctx).ok, false);
    assert.equal(checkRencana({ sesi: [{ ...sesi("A", "8 malam", 30) }], ditunda: [], pesan: "" }, ctx).ok, false);
  });
  it("2. durasi nol atau melewati batas jenis rencana ditolak", () => {
    assert.equal(checkRencana({ sesi: [sesi("A", "20:10", 0)], ditunda: [], pesan: "" }, ctx).ok, false);
    const r = checkRencana({ sesi: [sesi("A", "20:10", 50)], ditunda: [], pesan: "" }, ctx);
    assert.equal(r.ok, false);
    if (!r.ok) assert.match(r.masalah[0], /melewati batas 35/);
  });
  it("3. sesi bertabrakan atau jeda kurang dari 5 menit ditolak", () => {
    assert.equal(checkRencana({ sesi: [sesi("A", "20:10", 30), sesi("B", "20:30", 30)], ditunda: [], pesan: "" }, ctx).ok, false);
    assert.equal(checkRencana({ sesi: [sesi("A", "20:10", 30), sesi("B", "20:42", 30)], ditunda: [], pesan: "" }, ctx).ok, false);
  });
  it("4. sesi yang selesai setelah jam berhenti ditolak", () => {
    assert.equal(checkRencana({ sesi: [sesi("A", "22:00", 35)], ditunda: [], pesan: "" }, ctx).ok, false);
  });
  it("4. lewat tengah malam: jam berhenti 00.30 dibaca sebagai malam yang sama", () => {
    const malam = { batasSesi: 35, jamSekarang: "23:00", jamBerhenti: "00:30" };
    assert.ok(checkRencana({ sesi: [sesi("A", "23:10", 35), sesi("B", "23:55", 30)], ditunda: [], pesan: "" }, malam).ok);
    assert.equal(checkRencana({ sesi: [sesi("A", "00:10", 30)], ditunda: [], pesan: "" }, malam).ok, false);
  });
  it("5. sesi dan tugas ditunda wajib punya alasan", () => {
    assert.equal(checkRencana({ sesi: [{ ...sesi("A", "20:10", 30), alasan: "" }], ditunda: [], pesan: "" }, ctx).ok, false);
    assert.equal(checkRencana({ sesi: [], ditunda: [{ tugas: "B", alasan: "" }], pesan: "" }, ctx).ok, false);
  });
  it("sesi yang mulai sebelum jam sekarang ditolak", () => {
    assert.equal(checkRencana({ sesi: [sesi("A", "19:30", 30)], ditunda: [], pesan: "" }, ctx).ok, false);
  });
});

describe("rencana cadangan selalu lolos pemeriksaan", () => {
  const cerita =
    "Kuis Statistika besok jam 8. Laporan praktikum Kimia dikumpulkan lusa, kira-kira 2 jam. Rangkuman Sejarah bab 4 Jumat. Baca jurnal 45 menit.";
  const kasus = [
    { jamSekarang: "19:00", jamBerhenti: "22:30", level: "rendah", batas: 50 },
    { jamSekarang: "21:40", jamBerhenti: "22:30", level: "sedang", batas: 35 },
    { jamSekarang: "23:10", jamBerhenti: "01:00", level: "tinggi", batas: 25 },
    { jamSekarang: "22:20", jamBerhenti: "22:30", level: "tinggi", batas: 25 },
  ] as const;
  for (const k of kasus) {
    for (const modeCukup of [false, true]) {
      it(`${k.jamSekarang} sampai ${k.jamBerhenti}, ${k.level}, mode cukup ${modeCukup}`, () => {
        const r = rencanaCadangan({ cerita, hariIni: "2026-12-12", jamSekarang: k.jamSekarang, jamBerhenti: k.jamBerhenti, level: k.level, batasSesi: k.batas, modeCukup });
        const cek = checkRencana(r, { batasSesi: k.batas, jamSekarang: k.jamSekarang, jamBerhenti: k.jamBerhenti });
        assert.ok(cek.ok, cek.ok ? "" : cek.masalah.join(" | "));
        // Tidak ada tugas yang hilang: setiap tugas ada di sesi atau di daftar ditunda.
        const semua = new Set([...r.sesi.map((s) => s.tugas), ...r.ditunda.map((d) => d.tugas)]);
        assert.ok(semua.size >= 4, `tugas tercatat: ${[...semua].join(", ")}`);
      });
    }
  }
});

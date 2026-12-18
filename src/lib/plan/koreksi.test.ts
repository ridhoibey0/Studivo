import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { hitungKoreksi, labelRasio, terapkanKoreksi } from "./koreksi";
import type { SesiAktual } from "./timer";

const sesi = (tugas: string, menitFokus: number, status: SesiAktual["status"] = "selesai"): SesiAktual => ({
  no: 1,
  tugas,
  rencanaMulai: "19:30",
  mulaiAktual: "19:30",
  menitRencana: 50,
  menitDisesuaikan: null,
  menitFokus,
  status,
});
const tugas = (judul: string, estimasiMenit: number, tanggal = "2026-12-06") => ({ judul, estimasiMenit, dari: tanggal, sampai: tanggal });

describe("koreksi perkiraan", () => {
  const malam = [{ tanggal: "2026-12-06", sesi: [sesi("Kuis Statistika", 42), sesi("Laporan Fisika", 47), sesi("Esai Sosiologi (lanjutan)", 28), sesi("Esai Sosiologi", 14)] }];

  it("menghitung rasio fokus terhadap perkiraan dari tugas selesai, termasuk sesi lanjutan", () => {
    const k = hitungKoreksi([tugas("Kuis Statistika", 30), tugas("Laporan Fisika", 35), tugas("Esai Sosiologi", 30)], malam);
    assert.ok(k);
    assert.equal(k.jumlah, 3);
    assert.equal(k.perkiraan, 95);
    assert.equal(k.aktual, 131);
    assert.equal(k.rasio, 1.4);
  });

  it("tidak menyarankan apa-apa kalau datanya kurang dari 3 tugas", () => {
    assert.equal(hitungKoreksi([tugas("Kuis Statistika", 30), tugas("Laporan Fisika", 35)], malam), null);
  });

  it("tidak menyarankan apa-apa kalau selisihnya di bawah 15%", () => {
    assert.equal(hitungKoreksi([tugas("Kuis Statistika", 40), tugas("Laporan Fisika", 45), tugas("Esai Sosiologi", 40)], malam), null);
  });

  it("mengabaikan sesi di luar tanggal tugas dicatat sampai selesai", () => {
    const lain = [...malam, { tanggal: "2026-12-01", sesi: [sesi("Kuis Statistika", 200)] }];
    const k = hitungKoreksi([tugas("Kuis Statistika", 30), tugas("Laporan Fisika", 35), tugas("Esai Sosiologi", 30)], lain);
    assert.equal(k?.aktual, 131);
  });

  it("melewati tugas tanpa waktu fokus dan membatasi rasio di 0,5 sampai 2", () => {
    const k = hitungKoreksi(
      [tugas("Kuis Statistika", 10), tugas("Laporan Fisika", 10), tugas("Esai Sosiologi", 10), tugas("Rangkuman Sejarah", 60)],
      malam,
    );
    assert.equal(k?.jumlah, 3);
    assert.equal(k?.rasio, 2);
  });

  it("menerapkan rasio ke pilihan durasi terdekat", () => {
    const hasil = terapkanKoreksi([{ judul: "A", tenggat: null, estimasiMenit: 30, dahulukan: false }, { judul: "B", tenggat: null, estimasiMenit: 60, dahulukan: false }], 1.4);
    assert.deepEqual(hasil.map((t) => t.estimasiMenit), [45, 90]);
    assert.equal(labelRasio(1.4), "1,4×");
  });
});

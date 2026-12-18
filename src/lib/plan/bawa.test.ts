import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { tugasTertunda, type MalamSebelumnya } from "./bawa";
import type { SesiAktual } from "./timer";

const KEMARIN = "2026-12-11"; // Jumat
const HARI_INI = "2026-12-12";

const sesi = (no: number, tugas: string, status: SesiAktual["status"], menitRencana = 25, menitFokus = 0): SesiAktual => ({
  no,
  tugas,
  rencanaMulai: "20:00",
  mulaiAktual: null,
  menitRencana,
  menitDisesuaikan: null,
  menitFokus,
  status,
});

const malam = (isi: Partial<MalamSebelumnya>): MalamSebelumnya => ({
  tanggal: KEMARIN,
  jamSusun: "19:30",
  cerita: "Kuis Statistika besok jam 8 pagi. Laporan praktikum Kimia dikumpulkan Senin jam 23.59. Rangkuman Sejarah lusa",
  rencana: { sesi: [], ditunda: [], pesan: "" },
  tugas: null,
  ditundaPenyesuaian: [],
  sesi: null,
  ...isi,
});

describe("tugas yang dibawa dari malam sebelumnya", () => {
  it("tugas ditunda membawa tenggat pasti dari cerita kemarin", () => {
    const [t] = tugasTertunda(
      malam({ rencana: { sesi: [], ditunda: [{ tugas: "Laporan praktikum Kimia", alasan: "Tidak muat" }], pesan: "" } }),
      HARI_INI,
      "19:00",
    );
    assert.equal(t.judul, "Laporan praktikum Kimia");
    // "Senin" dihitung dari Jumat: 14 Des, bukan dari hari ini.
    assert.deepEqual(t.tenggat, { tanggal: "2026-12-14", jam: "23:59" });
    assert.equal(t.sumber, "ditunda");
    assert.equal(t.lewat, false);
  });

  it("sesi yang tidak tuntas dihitung sisa menitnya, sesi tuntas tidak dibawa", () => {
    const r = tugasTertunda(
      malam({
        sesi: [
          sesi(1, "Kuis Statistika", "selesai"),
          sesi(2, "Laporan praktikum Kimia", "dihentikan", 25, 10),
          sesi(3, "Laporan praktikum Kimia (lanjutan)", "belum"),
        ],
      }),
      HARI_INI,
      "19:00",
    );
    assert.equal(r.length, 1);
    assert.equal(r[0].judul, "Laporan praktikum Kimia");
    assert.equal(r[0].estimasiMenit, 40); // 15 sisa + 25
    assert.equal(r[0].sumber, "belum tuntas");
  });

  it("tenggat yang sudah lewat ditandai dan diurutkan paling bawah", () => {
    const r = tugasTertunda(
      malam({
        rencana: {
          sesi: [],
          ditunda: [
            { tugas: "Kuis Statistika", alasan: "x" },
            { tugas: "Rangkuman Sejarah", alasan: "x" },
          ],
          pesan: "",
        },
      }),
      HARI_INI,
      "19:00",
    );
    assert.equal(r.at(-1)?.judul, "Kuis Statistika");
    assert.equal(r.at(-1)?.lewat, true);
    assert.equal(r[0].lewat, false);
  });

  it("nama yang tidak cocok dengan daftar tetap dibawa tanpa tenggat", () => {
    const [t] = tugasTertunda(
      malam({ rencana: { sesi: [], ditunda: [{ tugas: "Baca jurnal (sisa ±30 menit)", alasan: "x" }], pesan: "" } }),
      HARI_INI,
      "19:00",
    );
    assert.equal(t.judul, "Baca jurnal");
    assert.equal(t.tenggat, null);
    assert.equal(t.estimasiMenit, 30);
  });

  it("sesi yang ditunda saat penyesuaian tidak dihitung dua kali", () => {
    const r = tugasTertunda(
      malam({ ditundaPenyesuaian: [{ tugas: "Rangkuman Sejarah" }], sesi: [sesi(1, "Rangkuman Sejarah", "ditunda", 25)] }),
      HARI_INI,
      "19:00",
    );
    assert.equal(r.length, 1);
    assert.equal(r[0].estimasiMenit, 25);
  });

  it("malam tanpa tugas tertunda menghasilkan daftar kosong", () => {
    assert.deepEqual(tugasTertunda(malam({ sesi: [sesi(1, "Kuis Statistika", "selesai")] }), HARI_INI, "19:00"), []);
  });
});

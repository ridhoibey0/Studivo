import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import type { TugasTertunda } from "./bawa";
import { dicentangAwal, gabungTertunda, seninDari, sinkronDariDaftar, statusSetelahMalam, susunMinggu, type TugasRow } from "./tersimpan";
import type { TugasDaftar } from "./tugas";

const HARI_INI = "2026-12-12"; // Sabtu
const row = (p: Partial<TugasRow> & { id: string; judul: string }): TugasRow => ({
  tenggatTanggal: null,
  tenggatJam: null,
  estimasiMenit: 60,
  sisaMenit: 60,
  dahulukan: false,
  status: "aktif",
  tanggalRencana: null,
  ...p,
});
const daftar = (judul: string, estimasiMenit = 45, tenggat: TugasDaftar["tenggat"] = null): TugasDaftar => ({
  judul,
  tenggat,
  estimasiMenit,
  dahulukan: false,
});
const tertunda = (judul: string, estimasiMenit: number, p: Partial<TugasTertunda> = {}): TugasTertunda => ({
  judul,
  tenggat: null,
  estimasiMenit,
  dahulukan: false,
  sumber: "ditunda",
  lewat: false,
  ...p,
});

describe("tugas tersimpan lintas malam", () => {
  it("rencana disimpan: tugas lama yang masih aktif diperbarui, yang baru dibuat", () => {
    const rows = [row({ id: "a", judul: "Laporan Kimia", estimasiMenit: 120 }), row({ id: "b", judul: "Kuis Lama", status: "selesai" })];
    const { ubah, buat } = sinkronDariDaftar([daftar("laporan kimia", 60), daftar("Kuis Lama", 30)], rows, HARI_INI);
    assert.equal(ubah.length, 1);
    assert.equal(ubah[0].id, "a");
    assert.equal(ubah[0].data.sisaMenit, 60);
    assert.equal(ubah[0].data.estimasiMenit, 120, "estimasi awal tidak mengecil");
    assert.equal(ubah[0].data.tanggalRencana, HARI_INI);
    assert.deepEqual(buat.map((b) => b.judul), ["Kuis Lama"], "tugas yang sudah selesai tidak dibuka lagi");
  });

  it("malam selesai: yang tidak tersisa jadi selesai, yang tersisa memakai menit sisanya", () => {
    const rows = [
      row({ id: "a", judul: "Kuis Statistika", tanggalRencana: HARI_INI }),
      row({ id: "b", judul: "Laporan Kimia", tanggalRencana: HARI_INI }),
      row({ id: "c", judul: "Rangkuman Sejarah", tanggalRencana: "2026-12-10" }),
    ];
    const hasil = statusSetelahMalam(rows, [tertunda("Laporan Kimia", 40)], HARI_INI);
    assert.deepEqual(hasil, [
      { id: "a", status: "selesai", sisaMenit: 0 },
      { id: "b", status: "aktif", sisaMenit: 40 },
    ]);
  });

  it("tugas dari Kalender ikut ditawarkan, tugas yang ditandai selesai tidak", () => {
    const rows = [
      row({ id: "a", judul: "UAS Kalkulus", tenggatTanggal: "2026-12-21", tenggatJam: "08:00", sisaMenit: 240 }),
      row({ id: "b", judul: "Laporan Kimia", status: "selesai", tanggalRencana: "2026-12-11" }),
      row({ id: "c", judul: "Rangkuman Sejarah", tanggalRencana: "2026-12-11" }),
    ];
    const hasil = gabungTertunda([tertunda("Laporan Kimia", 30), tertunda("Rangkuman Sejarah", 20)], rows, "2026-12-11", HARI_INI, "19:00");
    // UAS punya tenggat, Rangkuman tidak, jadi UAS lebih dulu. Laporan Kimia sudah ditandai selesai.
    assert.deepEqual(hasil.map((t) => t.judul), ["UAS Kalkulus", "Rangkuman Sejarah"]);
    assert.equal(hasil.find((t) => t.judul === "UAS Kalkulus")?.sumber, "daftar");
  });

  it("tugas dari Kalender dicentang otomatis hanya bila tenggatnya dekat", () => {
    const dekat = tertunda("Kuis", 30, { sumber: "daftar", tenggat: { tanggal: "2026-12-14", jam: "08:00" } });
    const jauh = tertunda("UAS", 240, { sumber: "daftar", tenggat: { tanggal: "2026-12-21", jam: "08:00" } });
    assert.equal(dicentangAwal(dekat, HARI_INI, "19:00"), true);
    assert.equal(dicentangAwal(jauh, HARI_INI, "19:00"), false);
    assert.equal(dicentangAwal(tertunda("Lama", 30, { lewat: true }), HARI_INI, "19:00"), false);
  });
});

describe("kalender mingguan", () => {
  it("minggu dimulai hari Senin", () => {
    assert.equal(seninDari("2026-12-12"), "2026-12-07");
    assert.equal(seninDari("2026-12-07"), "2026-12-07");
    assert.equal(seninDari("2026-12-13"), "2026-12-07");
  });

  it("tiap hari memuat tenggat, sesi dengan statusnya, dan jam berhenti", () => {
    const minggu = susunMinggu(
      "2026-12-07",
      HARI_INI,
      [
        {
          tanggal: "2026-12-10",
          jamBerhenti: "22:30",
          sesi: [
            { tugas: "Kuis", mulai: "19:30", durasi_menit: 35, alasan: "x" },
            { tugas: "Laporan", mulai: "20:15", durasi_menit: 35, alasan: "x" },
          ],
          aktual: [{ no: 1, tugas: "Kuis", rencanaMulai: "19:30", mulaiAktual: "19:31", menitRencana: 35, menitDisesuaikan: null, menitFokus: 35, status: "selesai" }],
        },
      ],
      [
        row({ id: "a", judul: "Presentasi", tenggatTanggal: "2026-12-13", tenggatJam: "10:00" }),
        row({ id: "b", judul: "Kuis", tenggatTanggal: "2026-12-13", tenggatJam: "08:00" }),
      ],
      "22:30",
    );
    assert.equal(minggu.length, 7);
    const kamis = minggu[3];
    assert.deepEqual(kamis.sesi.map((s) => s.status), ["selesai", null]);
    assert.equal(kamis.dariRencana, true);
    assert.equal(minggu[2].jamBerhenti, null, "hari lalu tanpa rencana tidak punya jam berhenti");
    assert.equal(minggu[5].jamBerhenti, "22:30", "hari ini memakai jam dari Pengaturan");
    assert.equal(minggu[5].hariIni, true);
    assert.deepEqual(minggu[6].tenggat.map((t) => t.judul), ["Kuis", "Presentasi"]);
  });
});

import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import * as T from "./timer";

const M = 60_000;
const rencana = {
  sesi: [
    { tugas: "Kuis Statistika", mulai: "20:00", durasi_menit: 30, alasan: "Tenggat besok." },
    { tugas: "Laporan Kimia", mulai: "20:40", durasi_menit: 25, alasan: "Tenggat lusa." },
  ],
  ditunda: [],
  pesan: "",
};
const L = T.susunLangkah(rencana, "19:50");
const t0 = Date.parse("2026-12-12T13:00:00Z");

describe("susunLangkah", () => {
  it("sesi dan jeda berurutan, jeda = celah di rencana", () => {
    assert.deepEqual(L.map((l) => [l.jenis, l.menit]), [["sesi", 30], ["jeda", 10], ["sesi", 25]]);
    assert.equal(L[0].jenis === "sesi" && L[0].mulai, "20:00");
  });
  it("lewat tengah malam tetap urut", () => {
    const x = T.susunLangkah({ ...rencana, sesi: [{ ...rencana.sesi[1], mulai: "00:10" }, { ...rencana.sesi[0], mulai: "23:30" }] }, "23:20");
    assert.equal(x[0].jenis === "sesi" && x[0].mulai, "23:30");
  });
});

describe("timer dihitung dari jam, bukan detak", () => {
  it("sesi habis sendiri lalu jeda langsung berjalan", () => {
    let s = T.mulai(T.awal(L), L, t0);
    const r = T.sinkron(s, L, t0 + 30 * M);
    s = r.state;
    assert.deepEqual(r.events, ["sesi-habis"]);
    assert.equal(s.i, 1);
    assert.equal(s.status, "jalan");
    assert.deepEqual(s.tuntas, [1]);
  });
  it("tab ditutup lama: semua langkah yang lewat disusul sekaligus, sesi berikutnya menunggu", () => {
    const s = T.mulai(T.awal(L), L, t0);
    const r = T.sinkron(s, L, t0 + 3 * 3600_000);
    assert.deepEqual(r.events, ["sesi-habis", "jeda-habis"]);
    assert.equal(r.state.i, 2);
    assert.equal(r.state.status, "siap");
  });
  it("waktu ditahan tidak dihitung fokus", () => {
    let s = T.mulai(T.awal(L), L, t0);
    s = T.tahan(s, L, t0 + 10 * M);
    s = T.mulai(s, L, t0 + 25 * M);
    s = T.tuntaskan(s, L, t0 + 30 * M);
    assert.equal(T.rekap(s, L).fokusMenit, 15);
    assert.equal(s.ditahan, 1);
  });
  it("sisaRencanaMenit menjumlahkan langkah yang tersisa", () => {
    const s = T.mulai(T.awal(L), L, t0);
    assert.equal(T.sisaRencanaMenit(s, L, t0 + 10 * M), 20 + 10 + 25);
  });
  it("bacaTimer menolak data rusak", () => {
    assert.equal(T.bacaTimer("{rusak", L).i, 0);
    assert.equal(T.bacaTimer(JSON.stringify({ v: 1, i: 99, tuntas: [], dilewati: [] }), L).i, 0);
    assert.equal(T.bacaTimer(JSON.stringify({ v: 2 }), L).status, "siap");
  });
});

describe("data per sesi", () => {
  it("jam mulai, menit fokus, dan status tiap sesi tercatat", () => {
    let s = T.mulai(T.awal(L), L, t0);
    s = T.tuntaskan(s, L, t0 + 22 * M); // selesai lebih cepat 8 menit
    s = T.lewati(s, L, t0 + 23 * M); // lewati jeda: sesi 2 langsung berjalan
    s = T.akhiri(s, L, t0 + 33 * M); // berhenti di tengah sesi 2
    const [a, b] = T.sesiAktual(s, L);
    assert.equal(a.status, "selesai");
    assert.equal(a.menitFokus, 22);
    assert.equal(a.mulaiAktual, T.jamDari(t0));
    assert.equal(a.rencanaMulai, "20:00");
    assert.equal(b.status, "dihentikan");
    assert.equal(b.menitFokus, 10);
  });
  it("sesi yang dilewati sebelum dimulai tidak punya jam mulai", () => {
    const s = T.lewati(T.awal(L), L, t0);
    const [a, b] = T.sesiAktual(s, L);
    assert.equal(a.status, "dilewati");
    assert.equal(a.mulaiAktual, null);
    assert.equal(b.status, "belum");
  });
});

describe("kegiatan jeda", () => {
  it("menilai hanya bisa setelah ditandai, dan batal tanda menghapus nilainya", () => {
    let s = { ...T.awal(L), i: 1 };
    assert.equal(T.nilaiKegiatan(s, "mata", true), s);
    s = T.tandaiKegiatan(s, "mata");
    s = T.nilaiKegiatan(s, "mata", true);
    assert.equal(s.nilaiKegiatan?.["1:mata"], true);
    s = T.nilaiKegiatan(s, "mata", true);
    assert.equal(s.nilaiKegiatan?.["1:mata"], undefined);
    s = T.nilaiKegiatan(s, "mata", false);
    s = T.tandaiKegiatan(s, "mata");
    assert.equal(s.nilaiKegiatan?.["1:mata"], undefined);
  });
});

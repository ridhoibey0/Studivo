import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { BALASAN_MEDIS, bacaBalasanAI, dekatkanEstimasi, faktaAsisten, jawabMalamIni, jawabTanpaAI, jawabTenggat, pesanMedis, type KonteksAsisten } from "./asisten";

const k: KonteksAsisten = {
  hariIni: "2026-12-12",
  jamSekarang: "19:00",
  tugas: [
    { judul: "Kuis Statistika", tanggal: "2026-12-13", jam: "08:00", sisaMenit: 60 },
    { judul: "UAS Kalkulus", tanggal: "2026-12-22", jam: "08:00", sisaMenit: 240 },
    { judul: "Baca bab 4 Sejarah", tanggal: null, jam: null, sisaMenit: 45 },
  ],
  adaCheckin: true,
  malamIni: { jamBerhenti: "22:30", sesi: [{ mulai: "19:30", durasi: 35, tugas: "Kuis Statistika" }], ditunda: ["Baca bab 4 Sejarah"] },
};
const fakta = faktaAsisten(k);

describe("asisten: jawaban tanpa AI", () => {
  it("tenggat minggu ini hanya memuat 7 hari ke depan", () => {
    const j = jawabTenggat(k);
    assert.match(j.balasan, /Kuis Statistika: besok 08\.00/);
    assert.doesNotMatch(j.balasan, /UAS Kalkulus/);
    assert.equal(j.buka, "kalender");
  });

  it("rencana malam ini mengarahkan ke check-in bila belum check-in", () => {
    assert.equal(jawabMalamIni({ ...k, adaCheckin: false, malamIni: null }).buka, "checkin");
    const j = jawabMalamIni(k);
    assert.match(j.balasan, /19\.30 Kuis Statistika \(35 menit\)/);
    assert.match(j.balasan, /Jam berhenti pukul 22\.30/);
  });

  it("tanpa AI, pesan berisi tugas tetap menghasilkan usulan dari pembaca aturan", () => {
    const j = jawabTanpaAI("Catat tugas: kuis biologi besok jam 9 pagi", k, "AI sedang tidak bisa menjawab.");
    assert.equal(j.usulan.length, 1);
    assert.equal(j.usulan[0].tanggal, "2026-12-13");
    assert.equal(j.usulan[0].jam, "09:00");
  });
});

describe("asisten: membaca balasan AI", () => {
  it("fakta tidak memuat nama atau email, hanya tugas dan jadwal", () => {
    assert.match(fakta, /Kuis Statistika \| tenggat Minggu, 13 Des pukul 08\.00 \(besok 08\.00\)/);
    assert.match(fakta, /besok = 2026-12-13/);
    assert.doesNotMatch(fakta, /@/);
  });

  it("usulan tugas dirapikan: estimasi dibulatkan ke pilihan, jam bawaan 23:59, tanggal lampau dibuang", () => {
    const j = bacaBalasanAI(
      {
        balasan: "Aku catat dua tugas.",
        usulan: [
          { judul: "Laporan Fisika", tanggal: "2026-12-15", jam: null, estimasi_menit: 100 },
          { judul: "Tugas lama", tanggal: "2026-12-01", jam: "10:00", estimasi_menit: 30 },
          { judul: "Esai", tanggal: null, jam: null, estimasi_menit: null },
        ],
        buka: null,
      },
      k,
      fakta,
      "catat laporan fisika senin",
    );
    assert.ok(j);
    assert.deepEqual(j.usulan, [
      { judul: "Laporan Fisika", tanggal: "2026-12-15", jam: "23:59", estimasiMenit: 90 },
      { judul: "Esai", tanggal: null, jam: null, estimasiMenit: 60 },
    ]);
  });

  it("menolak bentuk yang salah dan angka besar yang dikarang", () => {
    assert.equal(bacaBalasanAI({ jawab: "hai" }, k, fakta, ""), null);
    assert.equal(bacaBalasanAI({ balasan: "Tenggatnya pukul 17.45 tanggal 2027.", usulan: [] }, k, fakta, ""), null);
    assert.ok(bacaBalasanAI({ balasan: "Kerjakan 30 menit dulu, berhenti 22.30.", usulan: [] }, k, fakta, ""));
  });

  it("teks medis diganti kalimat tetap", () => {
    const j = bacaBalasanAI({ balasan: "Minum kopi supaya kuat begadang.", usulan: [], buka: null }, k, fakta, "");
    assert.equal(j?.balasan, BALASAN_MEDIS);
  });

  it("tugas yang sudah ada tidak diusulkan lagi, buka yang aneh jadi null, tanda pisah panjang diganti koma", () => {
    const j = bacaBalasanAI(
      { balasan: "Siap — cek dulu ya.", usulan: [{ judul: "kuis statistika", tanggal: null, jam: null, estimasi_menit: 30 }], buka: "none" },
      k,
      fakta,
      "",
    );
    assert.deepEqual(j, { balasan: "kuis statistika sudah ada di Kalender, jadi tidak ditambahkan lagi.", usulan: [], buka: "kalender" });
    const k2 = bacaBalasanAI({ balasan: "Siap — cek dulu ya.", usulan: [], buka: "none" }, k, fakta, "");
    assert.deepEqual(k2, { balasan: "Siap, cek dulu ya.", usulan: [], buka: null });
  });

  it("pertanyaan medis tidak dikirim ke AI", () => {
    assert.equal(pesanMedis("minum kopi biar kuat begadang?")?.balasan, BALASAN_MEDIS);
    assert.equal(pesanMedis("tugas apa yang paling mendesak?"), null);
  });

  it("estimasi dibulatkan ke pilihan terdekat", () => {
    assert.equal(dekatkanEstimasi(100), 90);
    assert.equal(dekatkanEstimasi(500), 240);
    assert.equal(dekatkanEstimasi(5), 15);
  });
});

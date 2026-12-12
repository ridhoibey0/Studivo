import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { gabungRiwayat, hitungKegiatan, rekomendasiJeda, type KondisiJeda } from "./jeda";

const biasa: KondisiJeda = { level: "rendah", jamLayar: 3, stres: 2, jamTidur: 8, reaksiPct: 0 };

describe("saran kegiatan jeda", () => {
  it("kondisi malam ini menentukan urutan: layar banyak = istirahat mata dulu", () => {
    const r = rekomendasiJeda({ ...biasa, jamLayar: 9 }, 1, 10);
    assert.equal(r[0].jenis, "mata");
    assert.match(r[0].alasan, /9 jam/);
  });
  it("kegiatan yang dinilai membantu naik dan diberi catatan", () => {
    const r = rekomendasiJeda(biasa, 1, 10, { napas: { disarankan: 4, dilakukan: 3, membantu: 3, kurang: 0 } });
    assert.equal(r[0].jenis, "napas");
    assert.match(r[0].alasan, /menilainya membantu/);
  });
  it("kegiatan yang dinilai kurang membantu turun", () => {
    const r = rekomendasiJeda({ ...biasa, jamLayar: 9 }, 1, 10, { mata: { disarankan: 4, dilakukan: 3, membantu: 0, kurang: 3 } });
    assert.notEqual(r[0].jenis, "mata");
  });
  it("satu penilaian belum cukup untuk mengubah urutan", () => {
    const r = rekomendasiJeda({ ...biasa, jamLayar: 9 }, 1, 10, { mata: { disarankan: 1, dilakukan: 1, membantu: 0, kurang: 1 } });
    assert.equal(r[0].jenis, "mata");
  });
  it("tidak ada klaim terapi atau pengobatan", () => {
    const r = rekomendasiJeda({ level: "tinggi", jamLayar: 10, stres: 5, jamTidur: 4, reaksiPct: 30 }, 3, 15);
    for (const x of r) assert.doesNotMatch(`${x.cara} ${x.alasan}`, /terapi|obat|sembuh|medis/i);
  });
});

describe("catatan kegiatan", () => {
  it("menghitung disarankan, dilakukan, dan penilaian", () => {
    const pertama = rekomendasiJeda(biasa, 1, 10)[0].jenis;
    const r = hitungKegiatan([{ indeks: 1, ke: 1, menit: 10 }], [`1:${pertama}`], biasa, {}, { [`1:${pertama}`]: true });
    assert.equal(r[pertama].dilakukan, 1);
    assert.equal(r[pertama].membantu, 1);
    assert.equal(r[pertama].kurang, 0);
  });
  it("gabungRiwayat menjumlahkan beberapa malam dan membaca data lama tanpa penilaian", () => {
    const g = gabungRiwayat([
      { mata: { disarankan: 2, dilakukan: 1 } },
      { mata: { disarankan: 1, dilakukan: 1, membantu: 1, kurang: 0 } },
      null,
      { bukanKegiatan: { disarankan: 9, dilakukan: 9 } },
    ]);
    assert.deepEqual(g, { mata: { disarankan: 3, dilakukan: 2, membantu: 1, kurang: 0 } });
  });
});

import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { SESSION_LIMIT_MIN } from "../fatigue";
import { penyesuaianDariUmpan } from "./umpan";

describe("rencana menyesuaikan dari umpan balik", () => {
  it("tanpa umpan balik, membantu, atau tanpa alasan: tidak ada penyesuaian", () => {
    assert.equal(penyesuaianDariUmpan(null, "sedang"), null);
    assert.equal(penyesuaianDariUmpan({ membantu: true, alasan: "terlalu_panjang" }, "sedang"), null);
    assert.equal(penyesuaianDariUmpan({ membantu: false, alasan: null }, "sedang"), null);
  });

  it("terlalu panjang: sesi 10 menit lebih pendek, paling pendek 20", () => {
    assert.equal(penyesuaianDariUmpan({ membantu: false, alasan: "terlalu_panjang" }, "rendah")?.targetSesi, 40);
    assert.equal(penyesuaianDariUmpan({ membantu: false, alasan: "terlalu_panjang" }, "sedang")?.targetSesi, 25);
    assert.equal(penyesuaianDariUmpan({ membantu: false, alasan: "terlalu_panjang" }, "tinggi")?.targetSesi, 20);
  });

  it("terlalu pendek: tidak pernah melewati batas jenis rencana", () => {
    for (const level of ["rendah", "sedang", "tinggi"] as const) {
      const p = penyesuaianDariUmpan({ membantu: false, alasan: "terlalu_pendek" }, level);
      assert.equal(p?.targetSesi, SESSION_LIMIT_MIN[level]);
      assert.equal(p?.sesiPenuh, true);
    }
  });

  it("terlalu banyak menyarankan mode cukup, urutan menyarankan menandai tugas", () => {
    assert.equal(penyesuaianDariUmpan({ membantu: false, alasan: "terlalu_banyak" }, "sedang")?.sarankanCukup, true);
    assert.equal(penyesuaianDariUmpan({ membantu: false, alasan: "urutan" }, "sedang")?.sarankanDahulukan, true);
  });

  it("alasan yang tidak dikenal diabaikan", () => {
    assert.equal(penyesuaianDariUmpan({ membantu: false, alasan: "lain" }, "sedang"), null);
  });

  it("pesan tidak memakai istilah medis", () => {
    for (const alasan of ["terlalu_panjang", "terlalu_pendek", "urutan", "terlalu_banyak"]) {
      const p = penyesuaianDariUmpan({ membantu: false, alasan }, "sedang");
      assert.doesNotMatch(p?.pesan ?? "", /diagnosis|gejala|kelelahan kronis|medis/i);
    }
  });
});

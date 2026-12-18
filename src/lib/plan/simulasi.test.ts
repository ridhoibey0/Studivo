import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { jadwalkan } from "./fallback";
import { opsiSimulasi, ringkas, simulasikan, type KonteksSimulasi } from "./simulasi";
import { keTerbaca, type TugasDaftar } from "./tugas";

const k: KonteksSimulasi = { hariIni: "2026-12-12", jamSekarang: "19:00", level: "sedang", batasSesi: 35 };
const daftar: TugasDaftar[] = [
  { judul: "Kuis Statistika", tenggat: { tanggal: "2026-12-13", jam: "08:00" }, estimasiMenit: 60, dahulukan: false },
  { judul: "Laporan praktikum Kimia", tenggat: { tanggal: "2026-12-14", jam: "23:59" }, estimasiMenit: 120, dahulukan: false },
  { judul: "Rangkuman Sejarah", tenggat: null, estimasiMenit: 90, dahulukan: false },
];

describe("simulasi kapasitas", () => {
  it("memakai penjadwal yang sama dengan server", () => {
    const r = jadwalkan({ cerita: "", hariIni: k.hariIni, jamSekarang: k.jamSekarang, jamBerhenti: "21:00", level: k.level, batasSesi: k.batasSesi, modeCukup: false, daftar: keTerbaca(daftar, k.hariIni, 19 * 60) });
    assert.deepEqual(simulasikan(k, daftar, "21:00", false), ringkas(daftar, r, k.jamSekarang));
  });

  it("tugas yang muat ditambah yang tidak muat sama dengan total, dan sesi berakhir sebelum jam berhenti", () => {
    const h = simulasikan(k, daftar, "21:00", false);
    assert.equal(h.total, 3);
    assert.equal(h.muat + h.tidakMuat.length, 3);
    assert.ok(h.tidakMuat.length > 0, "120 menit sore ini tidak cukup untuk 270 menit tugas");
    assert.ok(h.selesai && h.selesai <= "21:00");
    for (const t of h.tidakMuat) assert.ok(t.terjadwal < t.butuh);
  });

  it("berhenti lebih malam tidak pernah mengurangi waktu belajar", () => {
    const awal = simulasikan(k, daftar, "21:00", false);
    const malam = simulasikan(k, daftar, "21:30", false);
    assert.ok(malam.menitBelajar >= awal.menitBelajar);
    assert.ok(malam.muat >= awal.muat);
  });

  it("melewati tengah malam: jam berhenti 00.30 dihitung setelah 23.00", () => {
    const h = simulasikan({ ...k, jamSekarang: "23:00" }, daftar, "00:30", false);
    assert.ok(h.menitBelajar > 0);
    assert.ok(h.selesai !== null && h.selesai <= "00:30");
  });

  it("menawarkan tiga pilihan, tanpa 'lebih awal' kalau terlalu dekat dengan sekarang", () => {
    const semua = opsiSimulasi(k, daftar, "22:30", false);
    assert.deepEqual(semua.map((o) => o.id), ["awal", "malam", "cukup"]);
    assert.equal(semua[0].jamBerhenti, "22:00");
    assert.equal(semua[1].jamBerhenti, "23:00");
    assert.equal(semua[2].modeCukup, true);
    assert.deepEqual(opsiSimulasi(k, daftar, "19:40", false).map((o) => o.id), ["malam", "cukup"]);
  });

  it("tidak menawarkan berhenti lewat 03.00", () => {
    const ids = opsiSimulasi({ ...k, jamSekarang: "23:00" }, daftar, "02:45", false).map((o) => o.id);
    assert.ok(!ids.includes("malam"));
  });
});

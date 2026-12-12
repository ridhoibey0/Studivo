import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { bacaPolaSesi, bacaSesi, type MalamSesi } from "./pola-sesi";
import type { SesiAktual } from "./plan/timer";

const sesi = (no: number, mulai: string | null, status: SesiAktual["status"], fokus = 25): SesiAktual => ({
  no,
  tugas: `Tugas ${no}`,
  rencanaMulai: "20:00",
  mulaiAktual: mulai,
  menitRencana: 30,
  menitDisesuaikan: null,
  menitFokus: fokus,
  status,
});

describe("pengamatan dari data per sesi", () => {
  it("data terlalu sedikit: tidak ada pengamatan", () => {
    assert.deepEqual(bacaPolaSesi([{ tanggal: "2026-12-10", sesi: [sesi(1, "20:00", "selesai"), sesi(2, "21:00", "selesai")] }]), []);
  });

  it("jam mulai: menyebut angka dan jumlah sampel, tanpa klaim sebab-akibat", () => {
    const malam: MalamSesi[] = [
      { tanggal: "2026-12-08", sesi: [sesi(1, "19:30", "selesai"), sesi(2, "21:30", "dihentikan", 10)] },
      { tanggal: "2026-12-09", sesi: [sesi(1, "20:00", "selesai"), sesi(2, "22:00", "dilewati", 0)] },
      { tanggal: "2026-12-10", sesi: [sesi(1, "20:30", "selesai"), sesi(2, "23:30", "selesai")] },
    ];
    const p = bacaPolaSesi(malam);
    const jam = p.find((x) => x.judul.includes("sebelum 21.00"));
    assert.ok(jam, JSON.stringify(p));
    assert.match(jam.isi, /3 dari 3 sesi sebelum 21\.00 tuntas, dibanding 1 dari 3/);
    assert.match(jam.aturan, /bukan sebab-akibat/);
  });

  it("jam setelah tengah malam dihitung sebagai malam yang sama", () => {
    const malam: MalamSesi[] = [
      { tanggal: "2026-12-08", sesi: [sesi(1, "20:00", "dihentikan"), sesi(2, "00:30", "selesai")] },
      { tanggal: "2026-12-09", sesi: [sesi(1, "20:10", "dihentikan"), sesi(2, "01:00", "selesai")] },
      { tanggal: "2026-12-10", sesi: [sesi(1, "20:20", "dihentikan"), sesi(2, "00:10", "selesai")] },
    ];
    assert.ok(bacaPolaSesi(malam).some((x) => x.judul.includes("setelah 21.00 lebih sering tuntas")));
  });

  it("sesi tuntas lebih cepat dari rencana", () => {
    const malam: MalamSesi[] = [
      { tanggal: "2026-12-09", sesi: [sesi(1, "20:00", "selesai", 20), sesi(2, "20:40", "selesai", 22)] },
      { tanggal: "2026-12-10", sesi: [sesi(1, "20:00", "selesai", 21), sesi(2, "20:40", "selesai", 23)] },
    ];
    const p = bacaPolaSesi(malam);
    assert.ok(p.some((x) => x.judul === "Sesi yang tuntas rata-rata selesai 9 menit lebih cepat"), JSON.stringify(p));
  });

  it("sesi terakhir yang sering tidak tuntas", () => {
    const malam: MalamSesi[] = ["08", "09", "10"].map((d) => ({
      tanggal: `2026-12-${d}`,
      sesi: [sesi(1, "20:00", "selesai", 30), sesi(2, null, "ditunda", 0)],
    }));
    malam[0].sesi.push(sesi(3, "21:00", "selesai", 30));
    const p = bacaPolaSesi([...malam, { tanggal: "2026-12-11", sesi: [sesi(1, "20:00", "selesai", 30)] }]);
    assert.ok(p.some((x) => x.judul === "Sesi terakhir tidak tuntas pada 2 dari 3 malam"), JSON.stringify(p));
  });

  it("bacaSesi menolak data rusak", () => {
    assert.equal(bacaSesi(null), null);
    assert.equal(bacaSesi([{ no: 1 }]), null);
    assert.equal(bacaSesi([sesi(1, "25:00", "selesai")]), null);
    assert.equal(bacaSesi([sesi(1, "20:00", "selesai")])?.length, 1);
  });
});

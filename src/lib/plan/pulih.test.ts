import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { onTimeline, toMin } from "../time";
import { hitungPenyesuaian, terapkanPenyesuaian } from "./pulih";
import * as T from "./timer";
import { checkRencana } from "./validate";

const M = 60_000;
const t0 = Date.parse("2026-12-12T13:00:00Z");
const tiga = (mulai: string[]) => ({
  sesi: ["Kuis Statistika", "Laporan Kimia", "Rangkuman Sejarah"].map((tugas, k) => ({ tugas, mulai: mulai[k], durasi_menit: 35, alasan: `Urutan ${k + 1}.` })),
  ditunda: [],
  pesan: "",
});
// 20.00 sampai 22.05: 35 + 10 + 35 + 10 + 35 menit.
const L = T.susunLangkah(tiga(["20:00", "20:45", "21:30"]), "19:50");
const anchor = toMin("19:50");
const pada = (jam: string) => onTimeline(jam, anchor);

/** Periksa usulan dengan aturan yang sama seperti server. */
function lolos(p: NonNullable<ReturnType<typeof hitungPenyesuaian>>, jamSekarang: string, jamBerhenti: string) {
  const r = checkRencana(p.rencana, { batasSesi: 35, jamSekarang, jamBerhenti });
  assert.ok(r.ok, r.ok ? "" : r.masalah.join(" | "));
}

describe("penyesuaian jadwal", () => {
  it("masih muat: tidak ada usulan", () => {
    assert.equal(hitungPenyesuaian(T.awal(L), L, t0, pada("20:00"), pada("22:30")), null);
  });

  it("terlambat 20 menit: sesi dipendekkan, jam berhenti tetap", () => {
    const p = hitungPenyesuaian(T.awal(L), L, t0, pada("20:20"), pada("22:00"))!;
    assert.ok(p);
    assert.equal(p.ditunda.length, 0);
    assert.deepEqual(p.dipendekkan.map((x) => x.baru), [25, 25, 25]);
    assert.ok(p.selesaiBaru <= pada("22:00"));
    assert.ok(p.selesaiLama > pada("22:00"));
    lolos(p, "20:20", "22:00");
  });

  it("terlambat jauh: sesi terakhir ditunda, sisanya tidak di bawah 15 menit", () => {
    const p = hitungPenyesuaian(T.awal(L), L, t0, pada("21:20"), pada("22:00"))!;
    assert.deepEqual(p.ditunda.map((x) => x.tugas), ["Rangkuman Sejarah"]);
    assert.ok(p.rencana.sesi.every((s) => s.durasi_menit >= 15));
    assert.equal(p.rencana.ditunda[0].alasan, "Waktunya tidak cukup sebelum jam berhenti 22.00.");
    lolos(p, "21:20", "22:00");
  });

  it("tidak ada yang muat: semua ditunda dan malam ditutup", () => {
    const s = T.awal(L);
    const p = hitungPenyesuaian(s, L, t0, pada("21:55"), pada("22:00"))!;
    assert.equal(p.rencana.sesi.length, 0);
    assert.equal(p.ditunda.length, 3);
    const baru = terapkanPenyesuaian(s, p, t0);
    assert.equal(baru.status, "selesai");
    assert.deepEqual(T.sesiAktual(baru, L).map((x) => x.status), ["ditunda", "ditunda", "ditunda"]);
  });

  it("sesi sedang berjalan: usulan menunggu batas sesi", () => {
    const s = T.mulai(T.awal(L), L, t0);
    assert.equal(hitungPenyesuaian(s, L, t0, pada("21:30"), pada("22:00")), null);
  });

  it("saat jeda: sesi yang sudah tuntas tidak disentuh, sisa jeda ikut dihitung", () => {
    let s = T.mulai(T.awal(L), L, t0);
    s = T.sinkron(s, L, t0 + 35 * M).state; // sesi 1 tuntas, jeda berjalan
    assert.equal(s.i, 1);
    const p = hitungPenyesuaian(s, L, t0 + 35 * M, pada("21:00"), pada("22:00"))!;
    assert.ok(p);
    assert.equal(p.langkahBaru[0], L[0]);
    assert.equal(p.langkahBaru[1], L[1]);
    assert.ok(p.rencana.sesi.every((x) => x.tugas !== "Kuis Statistika"));
    lolos(p, "21:00", "22:00");
  });

  it("lewat tengah malam: jam berhenti 00.30", () => {
    const Lm = T.susunLangkah(tiga(["23:00", "23:45", "00:30"]), "22:50");
    const a = toMin("22:50");
    const p = hitungPenyesuaian(T.awal(Lm), Lm, t0, onTimeline("23:10", a), onTimeline("00:30", a))!;
    assert.ok(p);
    assert.ok(p.selesaiBaru <= onTimeline("00:30", a));
    lolos(p, "23:10", "00:30");
  });

  it("setelah dipakai: timer berjalan dengan jadwal baru dan rekap mencatat perubahannya", () => {
    const s = T.awal(L);
    const p = hitungPenyesuaian(s, L, t0, pada("21:20"), pada("22:00"))!;
    let baru = terapkanPenyesuaian(s, p, t0);
    const Lb = T.langkahBerlaku(baru, L);
    assert.equal(baru.sisaMs, p.rencana.sesi[0].durasi_menit * M);
    // Jalankan sampai habis: setelah tiap jeda, sesi berikutnya menunggu tombol Mulai.
    let t = t0;
    while (baru.status !== "selesai") {
      baru = T.mulai(baru, Lb, t);
      t += 3600_000;
      baru = T.sinkron(baru, Lb, t).state;
    }
    assert.equal(baru.status, "selesai");
    const sesi = T.sesiAktual(baru, L);
    assert.deepEqual(sesi.map((x) => x.status), ["selesai", "selesai", "ditunda"]);
    assert.equal(sesi[0].menitRencana, 35);
    assert.equal(sesi[0].menitDisesuaikan, p.rencana.sesi[0].durasi_menit);
    // Status tersimpan tetap terbaca setelah dimuat ulang.
    assert.equal(T.bacaTimer(JSON.stringify(baru), L).revisi?.length, Lb.length);
  });

  it("tanda sama untuk keadaan yang sama, beda bila sesi yang ditunda berubah", () => {
    const s = T.awal(L);
    const a = hitungPenyesuaian(s, L, t0, pada("20:20"), pada("22:00"))!;
    const b = hitungPenyesuaian(s, L, t0, pada("20:25"), pada("22:00"))!;
    const c = hitungPenyesuaian(s, L, t0, pada("21:20"), pada("22:00"))!;
    assert.equal(a.tanda, b.tanda);
    assert.notEqual(a.tanda, c.tanda);
  });
});

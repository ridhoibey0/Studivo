import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { jamBerhentiDari } from "./fatigue";
import { addDays, fromMin, idTime, localDate, localTime, onTimeline, toMin, weekday } from "./time";

describe("jam dan garis waktu malam", () => {
  it("toMin dan fromMin saling membalik, termasuk lewat tengah malam", () => {
    assert.equal(toMin("21:30"), 1290);
    assert.equal(fromMin(1290), "21:30");
    assert.equal(fromMin(1440 + 15), "00:15");
    assert.equal(fromMin(-30), "23:30");
  });

  it("onTimeline: jam setelah tengah malam ditaruh sesudah jam sekarang", () => {
    const sekarang = toMin("22:00");
    assert.equal(onTimeline("23:30", sekarang), toMin("23:30"));
    assert.equal(onTimeline("00:30", sekarang), 1440 + 30);
    // Toleransi 30 menit ke belakang: sesi yang baru dimulai tidak lompat ke besok.
    assert.equal(onTimeline("21:40", sekarang), toMin("21:40"));
    assert.equal(onTimeline("21:00", sekarang), 1440 + toMin("21:00"));
  });

  it("onTimeline setelah tengah malam: 00.30 dan 01.00 tetap berurutan", () => {
    const sekarang = toMin("00:20");
    assert.ok(onTimeline("01:00", sekarang) > onTimeline("00:30", sekarang));
  });

  it("idTime memakai titik", () => {
    assert.equal(idTime("07:05"), "07.05");
  });

  it("addDays dan weekday melewati pergantian bulan dan tahun", () => {
    assert.equal(addDays("2026-12-31", 1), "2027-01-01");
    assert.equal(addDays("2026-03-01", -1), "2026-02-28");
    assert.equal(weekday("2026-12-12"), 6); // Sabtu
  });
});

describe("zona waktu", () => {
  const d = new Date("2026-12-12T17:30:00Z");
  it("tanggal dan jam lokal mengikuti zona waktu pengguna, bukan server", () => {
    assert.equal(localDate("Asia/Jakarta", d), "2026-12-13");
    assert.equal(localTime("Asia/Jakarta", d), "00:30");
    assert.equal(localDate("Asia/Makassar", d), "2026-12-13");
    assert.equal(localTime("Asia/Makassar", d), "01:30");
    assert.equal(localDate("Europe/London", d), "2026-12-12");
  });
});

describe("jam berhenti dari jam bangun", () => {
  it("bangun 06.30, tidur 7,5 jam: berhenti 22.30", () => {
    assert.equal(jamBerhentiDari("06:30", 450), "22:30");
  });
  it("bangun 05.00, tidur 9 jam: berhenti sebelum tengah malam hari sebelumnya", () => {
    assert.equal(jamBerhentiDari("05:00", 540), "19:30");
  });
  it("bangun 09.00, tidur 7 jam: berhenti setelah tengah malam", () => {
    assert.equal(jamBerhentiDari("09:00", 420), "01:30");
  });
  it("dibulatkan ke bawah ke 5 menit", () => {
    assert.equal(jamBerhentiDari("06:17", 480), "21:45");
  });
});

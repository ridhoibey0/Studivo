import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { baselineFrom, median, scoreFatigue, slowdownPct } from "./fatigue";

describe("aturan tanda lelah", () => {
  it("tepat di ambang: tidur 6 jam bukan tanda lelah, 5,9 jam iya", () => {
    assert.equal(scoreFatigue({ sleepHours: 6, stress: 3, reactionSlowdownPct: 0 }).points, 0);
    assert.equal(scoreFatigue({ sleepHours: 5.9, stress: 3, reactionSlowdownPct: 0 }).points, 1);
  });
  it("stres 4 dan 5 dihitung, 3 tidak", () => {
    assert.equal(scoreFatigue({ sleepHours: 8, stress: 4, reactionSlowdownPct: null }).points, 1);
    assert.equal(scoreFatigue({ sleepHours: 8, stress: 3, reactionSlowdownPct: null }).points, 0);
  });
  it("reaksi tepat 15% lebih lambat dihitung, 14% tidak", () => {
    assert.equal(scoreFatigue({ sleepHours: 8, stress: 1, reactionSlowdownPct: 15 }).factors.reaction, true);
    assert.equal(scoreFatigue({ sleepHours: 8, stress: 1, reactionSlowdownPct: 14 }).factors.reaction, false);
  });
  it("jenis rencana: 0 tanda = biasa, 1 = ringan, 2 atau 3 = paling ringan", () => {
    assert.equal(scoreFatigue({ sleepHours: 8, stress: 1, reactionSlowdownPct: 0 }).level, "rendah");
    assert.equal(scoreFatigue({ sleepHours: 5, stress: 1, reactionSlowdownPct: 0 }).level, "sedang");
    assert.equal(scoreFatigue({ sleepHours: 5, stress: 5, reactionSlowdownPct: 0 }).level, "tinggi");
    assert.equal(scoreFatigue({ sleepHours: 5, stress: 5, reactionSlowdownPct: 40 }).level, "tinggi");
  });
  it("tes reaksi dilewati: reaksi tidak dihitung dan disebut di alasan", () => {
    const r = scoreFatigue({ sleepHours: 8, stress: 2, reactionSlowdownPct: null, reactionSkipped: true });
    assert.equal(r.factors.reaction, null);
    assert.match(r.reason, /dilewati/);
  });
  it("alasan tidak memakai istilah medis", () => {
    const r = scoreFatigue({ sleepHours: 4, stress: 5, reactionSlowdownPct: 30 });
    assert.doesNotMatch(r.reason, /diagnos|penyakit|gangguan|insomnia|depresi/i);
  });
});

describe("reaksi biasa (baseline)", () => {
  it("butuh 3 check-in", () => {
    assert.equal(baselineFrom([300, 320]), null);
    assert.equal(baselineFrom([300, 340, 320, 900]), 320);
  });
  it("median genap dan ganjil", () => {
    assert.equal(median([3, 1, 2]), 2);
    assert.equal(median([1, 2, 3, 4]), 3);
  });
  it("slowdownPct null bila data kurang", () => {
    assert.equal(slowdownPct(null, 300), null);
    assert.equal(slowdownPct(345, 300), 15);
  });
});

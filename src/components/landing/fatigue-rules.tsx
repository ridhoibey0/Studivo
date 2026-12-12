"use client";

import { useId, useState, type CSSProperties } from "react";
import { IconBrain, IconZap } from "@/components/app/icons";
import { Alert, CardTitle, LEVEL_TONE, LevelBadge, TONE } from "@/components/ui";
import { LEVEL_STYLE, THRESHOLDS, formatHours, scoreFatigue, type FatigueInput } from "@/lib/fatigue";
import { ReactionDemo } from "./reaction-demo";
import { SectionHead, WRAP } from "./section-head";

const fill = (v: number, min: number, max: number) => ({ "--fill": `${((v - min) / (max - min)) * 100}%` }) as CSSProperties;

export function FatigueRules() {
  const [sleep, setSleep] = useState(5);
  const [stress, setStress] = useState<FatigueInput["stress"]>(3);
  const [slow, setSlow] = useState(10);
  const [hasBaseline, setHasBaseline] = useState(true);
  const ids = { sleep: useId(), slow: useId(), base: useId() };

  const r = scoreFatigue({ sleepHours: sleep, stress, reactionSlowdownPct: hasBaseline ? slow : null });
  const tone = LEVEL_TONE[r.level];

  const rules = [
    { label: `Tidur kurang dari ${THRESHOLDS.sleepHours} jam`, hit: r.factors.sleep },
    { label: `Stres ${THRESHOLDS.stress} atau 5`, hit: r.factors.stress },
    { label: `Reaksi ${THRESHOLDS.reactionSlowdownPct}% atau lebih lambat dari biasanya`, hit: r.factors.reaction },
  ];

  return (
    <section id="aturan" aria-labelledby="aturan-judul" className="scroll-mt-20 py-20 md:py-24">
      <div className={WRAP}>
        <SectionHead id="aturan-judul" title="Tiga aturan yang bisa kamu periksa sendiri">
          Tiap aturan yang terpenuhi dihitung 1 tanda lelah. Tanpa tanda: rencana biasa. Satu tanda: rencana ringan. Dua atau tiga: rencana paling ringan. AI tidak ikut menentukan.
        </SectionHead>

        <div className="mt-10 grid gap-4 lg:grid-cols-[1fr_1.15fr]">
          <div className="flex flex-col gap-4">
            <div className="card p-6">
              <CardTitle icon={<IconZap />} tone="blue" title="Coba tes reaksi" sub="Versi singkat, 3 percobaan. Di aplikasi ada 8." />
              <div className="mt-5">
                <ReactionDemo />
              </div>
            </div>
            <Alert tone="amber" title="Batasan:">
              ambang ini buatan tim Studivo dan belum diuji secara medis. Reaksimu hanya dibandingkan dengan reaksimu sendiri.
            </Alert>
          </div>

          <div className="card p-6">
            <CardTitle icon={<IconBrain />} tone="blue" title="Coba aturannya" sub="Geser nilainya, saran dihitung ulang" />

            <div className="mt-6 space-y-5">
              <div>
                <div className="flex items-baseline justify-between">
                  <label htmlFor={ids.sleep} className="text-sm font-semibold">
                    Tidur semalam
                  </label>
                  <span className="text-sm font-semibold tabular-nums">{formatHours(sleep)}</span>
                </div>
                <input
                  id={ids.sleep}
                  type="range"
                  min={3}
                  max={10}
                  step={0.5}
                  value={sleep}
                  onChange={(e) => setSleep(Number(e.target.value))}
                  className="range"
                  style={fill(sleep, 3, 10)}
                />
              </div>

              <fieldset>
                <legend className="text-sm font-semibold">Tingkat stres</legend>
                <div className="mt-2 grid grid-cols-5 gap-1.5">
                  {([1, 2, 3, 4, 5] as const).map((n) => (
                    <label
                      key={n}
                      className={`flex min-h-11 cursor-pointer items-center justify-center rounded-xl border text-sm font-semibold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-iris ${
                        stress === n ? "border-iris bg-iris text-white" : "border-line bg-white text-ink hover:bg-mist"
                      }`}
                    >
                      <input type="radio" name="stres" value={n} checked={stress === n} onChange={() => setStress(n)} className="sr-only" />
                      {n}
                    </label>
                  ))}
                </div>
                <div className="mt-1.5 flex justify-between text-xs text-ink-2">
                  <span>Tenang</span>
                  <span>Sangat tertekan</span>
                </div>
              </fieldset>

              <div>
                <div className="flex items-baseline justify-between gap-3">
                  <label htmlFor={ids.slow} className={`text-sm font-semibold ${hasBaseline ? "" : "text-ink-2"}`}>
                    Reaksi dibanding biasanya
                  </label>
                  <span className="text-sm font-semibold tabular-nums">{hasBaseline ? `${slow > 0 ? "+" : ""}${slow}%` : "Dilewati"}</span>
                </div>
                <input
                  id={ids.slow}
                  type="range"
                  min={-10}
                  max={40}
                  step={1}
                  value={slow}
                  disabled={!hasBaseline}
                  onChange={(e) => setSlow(Number(e.target.value))}
                  className="range disabled:cursor-not-allowed disabled:opacity-40"
                  style={fill(slow, -10, 40)}
                />
                <label htmlFor={ids.base} className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-ink-2">
                  <input
                    id={ids.base}
                    type="checkbox"
                    checked={!hasBaseline}
                    onChange={(e) => setHasBaseline(!e.target.checked)}
                    className="size-4 accent-iris"
                  />
                  Belum ada 3 check-in, jadi reaksi biasamu belum ada
                </label>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-line" aria-live="polite">
              <ul className="divide-y divide-line">
                {rules.map((rule) => (
                  <li key={rule.label} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                    <span className={rule.hit === null ? "text-ink-2 line-through" : ""}>{rule.label}</span>
                    <span
                      className={`shrink-0 rounded-md px-2 py-0.5 font-bold tabular-nums ${
                        rule.hit ? "bg-red-50 text-red-600" : "bg-mist text-ink-2"
                      }`}
                    >
                      {rule.hit === null ? "–" : rule.hit ? "+1" : "0"}
                    </span>
                  </li>
                ))}
              </ul>
              <div className={`rounded-b-xl border-t px-4 py-4 ${TONE[tone].soft} ${TONE[tone].border}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className={`text-2xl font-extrabold ${LEVEL_STYLE[r.level].text}`}>{LEVEL_STYLE[r.level].judul}</p>
                  <LevelBadge level={r.level} points={r.points} short />
                </div>
                <p className="mt-2 text-sm leading-relaxed text-ink">{r.reason}</p>
                {!hasBaseline && <p className="mt-1.5 text-sm text-ink-2">Reaksi belum dihitung sampai 3 check-in pertama terkumpul.</p>}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

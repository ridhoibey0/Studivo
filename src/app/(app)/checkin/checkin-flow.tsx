"use client";

import { useId, useState, useTransition, type CSSProperties } from "react";
import { Spinner } from "@/components/app/field";
import { IconArrowRight, IconBed, IconBrain, IconCheck, IconEye } from "@/components/app/icons";
import { Alert, CardTitle, btn } from "@/components/ui";
import { REACTION, THRESHOLDS, formatHours } from "@/lib/fatigue";
import { simpanCheckin } from "./actions";
import { ReactionTest } from "./reaction-test";

const STRES = [
  { n: 1, label: "Tenang", on: "border-green-500 bg-green-50 text-green-700" },
  { n: 2, label: "Santai", on: "border-green-500 bg-green-50 text-green-700" },
  { n: 3, label: "Biasa", on: "border-amber-400 bg-amber-50 text-amber-700" },
  { n: 4, label: "Tegang", on: "border-red-500 bg-red-50 text-red-700" },
  { n: 5, label: "Tertekan", on: "border-red-500 bg-red-50 text-red-700" },
] as const;

type Step = "kondisi" | "reaksi";

const fill = (v: number, max: number) => ({ "--fill": `${(v / max) * 100}%` }) as CSSProperties;

export function CheckinFlow({ checkinKe, initial }: { checkinKe: number; initial?: { jamTidur: number; stres: number; jamLayar: number } }) {
  const [step, setStep] = useState<Step>("kondisi");
  const [jamTidur, setJamTidur] = useState(initial?.jamTidur ?? 7);
  const [stres, setStres] = useState<number | null>(initial?.stres ?? null);
  const [jamLayar, setJamLayar] = useState(initial?.jamLayar ?? 6);
  const [trials, setTrials] = useState<number[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const ids = { tidur: useId(), layar: useId(), stresHint: useId() };

  /** `t` kosong = tes reaksi dilewati. */
  function kirim(t: number[]) {
    if (stres === null) return;
    setTrials(t);
    setError(null);
    startTransition(async () => {
      const res = await simpanCheckin({ jamTidur, stres, jamLayar, percobaanMs: t });
      if (res?.error) setError(res.error);
    });
  }

  const kurangTidur = jamTidur < THRESHOLDS.sleepHours;

  return (
    <div>
      <Steps current={step === "kondisi" ? 0 : 1} />

      {step === "kondisi" && (
        <form
          className="mt-6 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (stres !== null) setStep("reaksi");
          }}
        >
          <div className="grid gap-4 md:grid-cols-2">
            <div className="card p-6">
              <CardTitle icon={<IconBed />} tone="violet" title={<label htmlFor={ids.tidur}>Jam tidur</label>} sub="Semalam" />
              <output htmlFor={ids.tidur} className={`mt-5 block text-4xl font-extrabold tracking-tight tabular-nums ${kurangTidur ? "text-berat" : "text-ink"}`}>
                {formatHours(jamTidur)}
              </output>
              <input
                id={ids.tidur}
                type="range"
                min={0}
                max={12}
                step={0.5}
                value={jamTidur}
                onChange={(e) => setJamTidur(Number(e.target.value))}
                className="range mt-2"
                style={fill(jamTidur, 12)}
              />
              <div className="relative h-4 text-xs text-ink-2" aria-hidden>
                <span className="absolute left-0">0</span>
                <span className="absolute -translate-x-1/2 font-semibold" style={{ left: `${(THRESHOLDS.sleepHours / 12) * 100}%` }}>
                  6
                </span>
                <span className="absolute right-0">12</span>
              </div>
              <p className={`mt-3 text-[13px] ${kurangTidur ? "font-medium text-berat" : "text-ink-2"}`}>
                {kurangTidur ? "Di bawah 6 jam: dihitung 1 tanda lelah." : "Di bawah 6 jam dihitung 1 tanda lelah."}
              </p>
            </div>

            <div className="card p-6">
              <CardTitle icon={<IconEye />} tone="blue" title={<label htmlFor={ids.layar}>Waktu layar</label>} sub="Hari ini, perkiraan" />
              <output htmlFor={ids.layar} className="mt-5 block text-4xl font-extrabold tracking-tight text-ink tabular-nums">
                {formatHours(jamLayar)}
              </output>
              <input
                id={ids.layar}
                type="range"
                min={0}
                max={16}
                step={0.5}
                value={jamLayar}
                onChange={(e) => setJamLayar(Number(e.target.value))}
                className="range mt-2"
                style={fill(jamLayar, 16)}
              />
              <div className="flex justify-between text-xs text-ink-2" aria-hidden>
                <span>0</span>
                <span>16</span>
              </div>
              <p className="mt-3 text-[13px] text-ink-2">Hanya dicatat untuk dashboard. Tidak mengubah rencana.</p>
            </div>
          </div>

          <fieldset className="card p-6" aria-describedby={ids.stresHint}>
            <legend className="sr-only">Tingkat stres sekarang</legend>
            <CardTitle icon={<IconBrain />} tone="amber" title="Tingkat stres" sub="Sekarang, skala 1 sampai 5" />
            <div className="mt-5 grid grid-cols-5 gap-2 sm:gap-3">
              {STRES.map((s) => {
                const on = stres === s.n;
                return (
                  <label
                    key={s.n}
                    className={`flex min-h-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 transition-colors has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-iris/20 ${
                      on ? s.on : "border-line bg-white text-ink hover:border-slate-300"
                    }`}
                  >
                    <input type="radio" name="stres" value={s.n} checked={on} onChange={() => setStres(s.n)} className="sr-only" />
                    <span className="text-2xl font-extrabold leading-none">{s.n}</span>
                    <span className={`text-[11px] font-semibold sm:text-xs ${on ? "" : "text-ink-2"}`}>{s.label}</span>
                  </label>
                );
              })}
            </div>
            <p id={ids.stresHint} className="mt-3 text-[13px] text-ink-2">
              Pilihan 4 atau 5 dihitung 1 tanda lelah.
            </p>
          </fieldset>

          <div className="card flex flex-col items-stretch gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[14px] text-ink-2" aria-live="polite">
              {stres === null ? "Pilih tingkat stres dulu." : `Check-in ke-${checkinKe}. Berikutnya tes reaksi sekitar 1 menit, boleh dilewati.`}
            </p>
            <button type="submit" disabled={stres === null} className={btn("primary", "lg")}>
              Lanjut ke tes reaksi
              <IconArrowRight />
            </button>
          </div>
        </form>
      )}

      {step === "reaksi" && !trials && (
        <div className="mt-6">
          <ReactionTest onComplete={kirim} onCancel={() => setStep("kondisi")} onSkip={() => kirim([])} />
        </div>
      )}

      {step === "reaksi" && trials && (
        <div className="card mt-6 p-6 sm:p-8" aria-live="polite">
          {pending || !error ? (
            <div className="flex items-center gap-3">
              <Spinner className="size-5 text-iris" />
              <p className="text-lg font-bold">Menyimpan dan menghitung hasil check-in…</p>
            </div>
          ) : (
            <div>
              <Alert tone="red" role="alert" title="Check-in belum tersimpan.">
                {error}
              </Alert>
              <div className="mt-5 flex flex-wrap gap-3">
                <button type="button" onClick={() => kirim(trials)} className={btn("primary")}>
                  Kirim check-in lagi
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTrials(null);
                    setError(null);
                  }}
                  className={btn("secondary")}
                >
                  Ulangi tes reaksi
                </button>
              </div>
            </div>
          )}
          <p className="mt-4 text-sm text-ink-2">
            {trials.length === 0
              ? "Tes reaksi dilewati."
              : `${trials.length} percobaan · ${trials.filter((t) => t >= REACTION.slowMs).length} lambat`}
          </p>
        </div>
      )}
    </div>
  );
}

function Steps({ current }: { current: number }) {
  const steps = ["Kondisi", "Tes reaksi", "Hasil"];
  return (
    <ol className="card flex items-center gap-2 px-4 py-3 sm:gap-4 sm:px-6" aria-label="Langkah check-in">
      {steps.map((s, i) => {
        const done = i < current;
        const now = i === current;
        return (
          <li key={s} aria-current={now ? "step" : undefined} className="flex flex-1 items-center gap-2 last:flex-none sm:gap-3">
            <span
              className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold ${
                done ? "bg-green-500 text-white" : now ? "bg-iris text-white" : "bg-mist text-ink-2"
              }`}
            >
              {done ? <IconCheck /> : i + 1}
            </span>
            <span className={`text-sm font-semibold ${now ? "text-ink" : "text-ink-2"} ${now ? "" : "hidden sm:inline"}`}>{s}</span>
            {i < steps.length - 1 && <span aria-hidden className={`h-0.5 flex-1 rounded-full ${done ? "bg-green-500" : "bg-line"}`} />}
          </li>
        );
      })}
    </ol>
  );
}

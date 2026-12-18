"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { IconZap } from "@/components/app/icons";
import { Alert, CardTitle, btn } from "@/components/ui";
import { REACTION, median } from "@/lib/fatigue";

type Phase = "intro" | "waiting" | "go" | "early" | "between" | "done";

/**
 * Tes reaksi: layar gelap, lingkaran muncul setelah jeda acak 1,5–4 detik, pengguna mengetuk secepatnya.
 * 2 percobaan latihan (tidak dicatat), lalu 8 percobaan. Ketukan sebelum lingkaran muncul = salah mulai, diulang.
 * Tes boleh dilewati; reaksi lalu tidak ikut dihitung.
 */
export function ReactionTest({
  onComplete,
  onCancel,
  onSkip,
}: {
  onComplete: (trialsMs: number[]) => void;
  onCancel: () => void;
  onSkip: () => void;
}) {
  const [phase, setPhase] = useState<Phase>("intro");
  const [trials, setTrials] = useState<number[]>([]);
  const [latihan, setLatihan] = useState<number>(REACTION.practice);
  const [terakhir, setTerakhir] = useState(0);
  const [falseStarts, setFalseStarts] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shownAt = useRef(0);
  const padRef = useRef<HTMLButtonElement>(null);

  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => clear, []);

  const arm = useCallback(() => {
    clear();
    setPhase("waiting");
    const delay = REACTION.minDelayMs + Math.random() * (REACTION.maxDelayMs - REACTION.minDelayMs);
    timer.current = setTimeout(() => {
      shownAt.current = performance.now();
      setPhase("go");
    }, delay);
  }, []);

  function start() {
    setTrials([]);
    setLatihan(REACTION.practice);
    setFalseStarts(0);
    arm();
    requestAnimationFrame(() => padRef.current?.focus());
  }

  function press() {
    if (phase === "waiting") {
      clear();
      setFalseStarts((n) => n + 1);
      setPhase("early");
      return;
    }
    if (phase === "go") {
      const rt = Math.round(performance.now() - shownAt.current);
      setTerakhir(rt);
      if (latihan > 0) {
        setLatihan(latihan - 1);
        setPhase("between");
        return;
      }
      const next = [...trials, rt];
      setTrials(next);
      if (next.length >= REACTION.trials) {
        setPhase("done");
        onComplete(next);
      } else {
        setPhase("between");
      }
      return;
    }
    if (phase === "early" || phase === "between") arm();
  }

  function cancel() {
    clear();
    setPhase("intro");
    setTrials([]);
    setLatihan(REACTION.practice);
  }

  if (phase === "intro") {
    return (
      <div className="card p-6 sm:p-8">
        <CardTitle
          icon={<IconZap />}
          tone="blue"
          title="Tes reaksi"
          sub={`${REACTION.practice} latihan, lalu ${REACTION.trials} percobaan. Sekitar 1 menit.`}
        />
        <h2 className="mt-6 text-2xl font-extrabold tracking-tight sm:text-3xl">Ketuk saat lingkaran kuning muncul</h2>
        <ol className="mt-5 space-y-3 text-[15px] leading-relaxed">
          {[
            "Kotak gelap muncul. Tunggu sampai lingkaran kuning tampil, antara 1,5 dan 4 detik.",
            "Begitu lingkaran tampil, ketuk kotaknya, klik, atau tekan spasi secepat mungkin.",
            `${REACTION.practice} percobaan pertama hanya latihan dan tidak dicatat.`,
          ].map((t, i) => (
            <li key={i} className="flex gap-3">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-sky text-sm font-bold text-iris">
                {i + 1}
              </span>
              <span>{t}</span>
            </li>
          ))}
        </ol>
        <Alert tone="blue" className="mt-6">
          Kecepatan ketukan dipengaruhi perangkat. Pakai perangkat yang sama setiap hari supaya hasilnya bisa dibandingkan
          dengan reaksi biasamu.
        </Alert>
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
            <button type="button" onClick={onCancel} className={btn("secondary", "lg")}>
              Kembali
            </button>
            <button type="button" onClick={onSkip} className={btn("ghost", "lg")}>
              Lewati tes
            </button>
          </div>
          <button type="button" onClick={start} className={btn("primary", "lg")}>
            Mulai latihan
          </button>
        </div>
        <p className="mt-3 text-[13px] text-ink-2">Kalau dilewati, rencana malam ini hanya memakai jam tidur dan stres.</p>
      </div>
    );
  }

  const done = trials.length;
  const masihLatihan = latihan > 0 || (phase === "between" && done === 0);
  const latihanKe = REACTION.practice - latihan + (phase === "between" ? 0 : 1);
  const label: Record<Exclude<Phase, "intro">, string> = {
    waiting: "Tunggu…",
    go: "Ketuk sekarang",
    early: "Terlalu cepat",
    between: `${terakhir} ms`,
    done: "Selesai",
  };
  const hint: Record<Exclude<Phase, "intro">, string> = {
    waiting: "Jangan ketuk dulu.",
    go: "",
    early: "Kamu mengetuk sebelum lingkaran muncul. Percobaan ini diulang. Ketuk untuk lanjut.",
    between:
      done === 0 && latihan === 0
        ? "Latihan selesai. Mulai sekarang dicatat. Ketuk untuk lanjut."
        : done === 0
          ? "Latihan, tidak dicatat. Ketuk untuk lanjut."
          : terakhir >= REACTION.slowMs
            ? "Tercatat lambat. Ketuk untuk percobaan berikutnya."
            : "Ketuk untuk percobaan berikutnya.",
    done: `Nilai tengah ${median(trials)} ms.`,
  };

  return (
    <div className="card p-3 sm:p-4">
      <div className="flex items-center justify-between gap-3 px-2 pb-3 pt-1">
        <p className="text-sm font-semibold text-ink">
          {masihLatihan
            ? `Latihan ${Math.min(latihanKe, REACTION.practice)} dari ${REACTION.practice}`
            : `Percobaan ${Math.min(done + 1, REACTION.trials)} dari ${REACTION.trials}`}
        </p>
        <ol className="flex gap-1.5" aria-hidden>
          {Array.from({ length: REACTION.trials }, (_, i) => (
            <li
              key={i}
              className={`h-2 w-5 rounded-full ${
                i < done ? (trials[i] >= REACTION.slowMs ? "bg-red-500" : "bg-green-500") : i === done ? "bg-iris" : "bg-mist"
              }`}
            />
          ))}
        </ol>
      </div>

      <button
        ref={padRef}
        type="button"
        disabled={phase === "done"}
        onPointerDown={(e) => {
          if (e.pointerType === "mouse" && e.button !== 0) return;
          press();
        }}
        onKeyDown={(e) => {
          if (e.key === " " || e.key === "Enter") {
            e.preventDefault();
            if (!e.repeat) press();
          }
        }}
        aria-describedby="reaksi-hint"
        className={`relative flex min-h-[52vh] w-full touch-manipulation select-none items-center justify-center overflow-hidden rounded-xl text-white transition-colors sm:min-h-[420px] ${
          phase === "early" ? "bg-red-600" : "bg-slate-900"
        }`}
      >
        <span
          aria-hidden
          className={`absolute size-32 rounded-full bg-amber-400 shadow-[0_0_80px_rgb(251_191_36/0.6)] transition-transform duration-75 sm:size-40 ${
            phase === "go" ? "scale-100" : "scale-0"
          }`}
        />
        <span className={`relative text-4xl font-extrabold tracking-tight sm:text-5xl ${phase === "go" ? "sr-only" : ""}`}>{label[phase]}</span>
      </button>

      <div className="flex items-center justify-between gap-3 px-2 pb-1 pt-3">
        <p id="reaksi-hint" aria-live="polite" className="min-h-5 text-sm text-ink-2">
          <span className="sr-only">{label[phase]}. </span>
          {hint[phase]}
          {falseStarts > 0 && phase !== "early" && <span className="ml-1">({falseStarts}× terlalu cepat)</span>}
        </p>
        {phase !== "done" && (
          <button type="button" onClick={cancel} className={btn("ghost", "sm")}>
            Batalkan tes
          </button>
        )}
      </div>
    </div>
  );
}
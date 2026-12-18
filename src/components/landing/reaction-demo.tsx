"use client";

import { useEffect, useId, useRef, useState } from "react";

const TRIALS = 3;
const SLOW_MS = 500;

type Phase = "idle" | "waiting" | "go" | "early" | "between" | "done";

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
}

/** Tes reaksi versi singkat. Aturan sama dengan PRD: jeda acak 1,5–4 detik, salah mulai diulang, ≥500 ms lambat. */
export function ReactionDemo() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [times, setTimes] = useState<number[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shownAt = useRef(0);
  const statusId = useId();

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  function startWaiting() {
    setPhase("waiting");
    const delay = 1500 + Math.random() * 2500;
    timer.current = setTimeout(() => {
      shownAt.current = performance.now();
      setPhase("go");
    }, delay);
  }

  function press() {
    switch (phase) {
      case "idle":
      case "early":
      case "between":
        startWaiting();
        break;
      case "waiting":
        if (timer.current) clearTimeout(timer.current);
        setPhase("early");
        break;
      case "go": {
        const rt = Math.round(performance.now() - shownAt.current);
        const next = [...times, rt];
        setTimes(next);
        setPhase(next.length >= TRIALS ? "done" : "between");
        break;
      }
      case "done":
        setTimes([]);
        startWaiting();
        break;
    }
  }

  const last = times[times.length - 1];
  const status: Record<Phase, { title: string; hint: string }> = {
    idle: { title: "Ketuk untuk mulai", hint: "Ketuk area gelap saat lingkaran kuning muncul." },
    waiting: { title: "Tunggu…", hint: "Jangan ketuk dulu." },
    go: { title: "Ketuk sekarang", hint: "" },
    early: { title: "Terlalu cepat", hint: "Salah mulai, percobaan diulang. Ketuk lagi." },
    between: {
      title: `${last} ms`,
      hint: `Percobaan ${times.length} dari ${TRIALS}${last >= SLOW_MS ? ", tercatat lambat" : ""}. Ketuk untuk lanjut.`,
    },
    done: { title: `Nilai tengah ${times.length ? median(times) : 0} ms`, hint: "Ketuk untuk mengulang." },
  };

  const padTone = phase === "early" ? "bg-red-600" : "bg-slate-900";

  return (
    <div>
      <button
        type="button"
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
        className={`relative flex aspect-[4/3] w-full touch-manipulation select-none items-center justify-center overflow-hidden rounded-xl text-white transition-colors ${padTone}`}
        aria-describedby={statusId}
      >
        <span
          aria-hidden
          className={`absolute size-24 rounded-full bg-amber-400 shadow-[0_0_60px_rgb(251_191_36/0.6)] transition-transform duration-75 ${
            phase === "go" ? "scale-100" : "scale-0"
          }`}
        />
        <span className={`relative px-4 text-center text-2xl font-extrabold tracking-tight ${phase === "go" ? "sr-only" : ""}`}>
          {status[phase].title}
        </span>
      </button>

      <p id={statusId} aria-live="polite" className="mt-3 min-h-10 text-sm leading-relaxed text-ink-2">
        <span className="sr-only">{status[phase].title}. </span>
        {status[phase].hint}
      </p>

      <ol className="mt-1 grid grid-cols-3 gap-1.5" aria-label="Hasil percobaan">
        {Array.from({ length: TRIALS }, (_, i) => {
          const t = times[i];
          return (
            <li
              key={i}
              className={`rounded-lg px-1 py-2 text-center text-sm font-semibold tabular-nums ${
                t === undefined ? "bg-mist text-ink-2" : t >= SLOW_MS ? "bg-red-50 text-red-600" : "bg-sky text-iris"
              }`}
            >
              {t === undefined ? `#${i + 1}` : `${t} ms`}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

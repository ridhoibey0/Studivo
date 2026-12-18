"use client";

import { useId, useState } from "react";
import { IconBrain, IconCoffee, IconRencana } from "@/components/app/icons";
import { Alert, CardTitle, LevelBadge, Pill, SampleTag } from "@/components/ui";
import { SESSION_LIMIT_MIN, formatHours } from "@/lib/fatigue";
import { BASELINE_MS, CHECKIN_LELAH, CHECKIN_SEGAR, SAMPLE_PLANS, SAMPLE_STORY, durationMin, idTime, type SamplePlan } from "@/lib/sample-plans";
import { SectionHead, WRAP } from "./section-head";

type Kondisi = "segar" | "lelah";

export function ComparePlans() {
  const [kondisi, setKondisi] = useState<Kondisi>("lelah");
  const [cukup, setCukup] = useState(true);
  const [autoNote, setAutoNote] = useState(true);
  const switchId = useId();

  const checkin = kondisi === "segar" ? CHECKIN_SEGAR : CHECKIN_LELAH;
  const plan = SAMPLE_PLANS[`${kondisi}-${cukup ? "cukup" : "penuh"}`];
  const sesiCount = plan.items.filter((i) => i.kind === "sesi").length;

  function pick(k: Kondisi) {
    setKondisi(k);
    // PRD: mode cukup disarankan otomatis saat tingkat lelah tinggi, pengguna boleh menolak.
    setCukup(k === "lelah");
    setAutoNote(k === "lelah");
  }

  return (
    <section id="demo" aria-labelledby="contoh-judul" className="scroll-mt-20 border-y border-line bg-white py-20 md:py-24">
      <div className={WRAP}>
        <SectionHead id="contoh-judul" title="Tugas yang sama, hasil check-in berbeda">
          Ganti hasil check-in-nya dan lihat rencananya berubah. Semua angka di sini data contoh.
        </SectionHead>

        <figure className="mt-8 rounded-2xl border border-line bg-bg p-5">
          <figcaption className="text-sm font-semibold text-ink-2">Tugas yang ditulis</figcaption>
          <blockquote className="mt-1.5 text-[17px] leading-relaxed text-ink">&ldquo;{SAMPLE_STORY}&rdquo;</blockquote>
        </figure>

        {/* Kontrol */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div role="radiogroup" aria-label="Contoh hasil check-in" className="inline-flex rounded-xl bg-mist p-1">
            {(["segar", "lelah"] as const).map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={kondisi === k}
                onClick={() => pick(k)}
                className={`min-h-11 flex-1 rounded-lg px-4 text-sm font-semibold transition-colors sm:flex-none ${
                  kondisi === k ? "bg-white text-ink shadow-sm" : "text-ink-2 hover:text-ink"
                }`}
              >
                {k === "segar" ? "Tanpa tanda lelah" : "Tiga tanda lelah"}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-line pl-4 pr-1">
            <label htmlFor={switchId} className="text-sm font-semibold">
              Mode cukup
            </label>
            <button
              id={switchId}
              type="button"
              role="switch"
              aria-checked={cukup}
              onClick={() => {
                setCukup((v) => !v);
                setAutoNote(false);
              }}
              className="grid h-11 w-14 shrink-0 place-items-center"
            >
              {/* Area ketuk 44px, jalur switch tetap 28px. Jalur mati memakai ink-2 supaya kontrasnya 3:1 ke putih. */}
              <span aria-hidden className={`relative h-7 w-12 rounded-full transition-colors ${cukup ? "bg-iris" : "bg-ink-2"}`}>
                <span
                  className={`absolute left-0 top-1 size-5 rounded-full bg-white shadow transition-transform ${
                    cukup ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </span>
            </button>
          </div>
        </div>

        <div aria-live="polite">
          {kondisi === "lelah" && autoNote && cukup && (
            <Alert tone="amber" className="mt-4" title="Mode cukup menyala otomatis:">
              rencana paling ringan disarankan, jadi hanya tugas bertenggat dalam 24 jam yang dijadwalkan. Kamu boleh mematikannya.
            </Alert>
          )}
        </div>

        {/* Hasil */}
        <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,22rem)_1fr]">
          <div className="card p-6">
            <div className="flex items-start justify-between gap-2">
              <CardTitle icon={<IconBrain />} tone={checkin.level === "tinggi" ? "orange" : "green"} title="Hasil check-in" />
              <SampleTag />
            </div>
            <div className="mt-4">
              <LevelBadge level={checkin.level} points={checkin.poin} />
            </div>
            <dl className="mt-4 divide-y divide-line text-sm">
              <Row k="Tidur" v={formatHours(checkin.tidurJam)} />
              <Row k="Stres" v={`${checkin.stres} dari 5`} />
              <Row k="Reaksi" v={`${checkin.reaksiMs} ms (${checkin.selisihPct > 0 ? "+" : ""}${checkin.selisihPct}%)`} />
              <Row k="Reaksi biasanya" v={`${BASELINE_MS} ms`} />
              <Row k="Panjang sesi maksimal" v={`${SESSION_LIMIT_MIN[checkin.level]} menit`} />
            </dl>
            <p className="mt-3 text-sm leading-relaxed text-ink-2">{checkin.alasan}</p>
          </div>

          <div className="card p-6">
            <CardTitle
              icon={<IconRencana />}
              tone="blue"
              title="Rencana malam ini"
              sub={`${sesiCount} sesi, jam berhenti ${idTime(plan.jamBerhenti)}`}
            />
            <p className="mt-4 rounded-xl bg-mist px-4 py-3 text-[15px] font-medium text-ink">{plan.pesan}</p>
            <Timeline plan={plan} />
            <div className="mt-5 border-t border-line pt-4">
              <h3 className="text-sm font-semibold">Ditunda</h3>
              {plan.ditunda.length === 0 ? (
                <p className="mt-1 text-sm text-ink-2">Tidak ada tugas yang ditunda.</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {plan.ditunda.map((d) => (
                    <li key={d.tugas} className="rounded-xl bg-mist px-4 py-3">
                      <p className="text-sm font-semibold">{d.tugas}</p>
                      <p className="mt-0.5 text-sm text-ink-2">{d.alasan}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-3 rounded-2xl border border-line bg-bg p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[15px] text-ink">
            Mau coba alurnya sendiri? Akun demo berisi data contoh 7 hari, dan check-in malam ini masih kosong untuk kamu isi.
          </p>
          <Pill href="/masuk?demo=1" variant="secondary" className="shrink-0">
            Coba akun demo
          </Pill>
        </div>
      </div>
    </section>
  );
}

function Timeline({ plan }: { plan: SamplePlan }) {
  return (
    <ol className="mt-4 space-y-2">
      {plan.items.map((it, i) =>
        it.kind === "sesi" ? (
          <li key={i} className="flex gap-3 rounded-xl border border-line p-3">
            <span className="w-11 shrink-0 pt-0.5 text-sm font-semibold tabular-nums">{idTime(it.mulai)}</span>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-sm font-semibold">{it.tugas}</p>
                <span className="shrink-0 rounded-md bg-sky px-2 py-0.5 text-xs font-semibold tabular-nums text-iris">
                  {durationMin(it.mulai, it.selesai)} mnt
                </span>
              </div>
              <p className="mt-1 text-sm leading-relaxed text-ink-2">{it.alasan}</p>
            </div>
          </li>
        ) : (
          <li key={i} className="flex items-center gap-3 px-3 py-1">
            <span className="w-11 shrink-0 text-sm tabular-nums text-ink-2">{idTime(it.mulai)}</span>
            <span className="flex items-center gap-1.5 text-sm text-ink-2">
              <IconCoffee className="size-4" />
              Jeda {durationMin(it.mulai, it.selesai)} menit, jauh dari layar
            </span>
          </li>
        ),
      )}
      <li className="flex items-center gap-3 px-3 pt-1">
        <span className="w-11 shrink-0 text-sm font-bold tabular-nums">{idTime(plan.jamBerhenti)}</span>
        <span className="h-0.5 flex-1 rounded bg-lamp" aria-hidden />
        <span className="text-sm font-semibold text-amber-700">Jam berhenti</span>
      </li>
    </ol>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="text-ink-2">{k}</dt>
      <dd className="text-right font-semibold tabular-nums">{v}</dd>
    </div>
  );
}

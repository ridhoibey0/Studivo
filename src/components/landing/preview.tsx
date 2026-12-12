import { IconBrain, IconRencana, IconTimer } from "@/components/app/icons";
import { CardTitle, ProgressBar, SampleTag, TONE } from "@/components/ui";
import { formatHours } from "@/lib/fatigue";
import { CHECKIN_LELAH, SAMPLE_PLANS, idTime } from "@/lib/sample-plans";

/** Tiga kartu dari aplikasi, diisi data contoh. Dipakai di hero. */
export function Preview() {
  const c = CHECKIN_LELAH;
  const plan = SAMPLE_PLANS["lelah-cukup"];
  const sesi = plan.items.filter((i) => i.kind === "sesi");

  return (
    <div className="min-w-0">
      <p className="mb-3 flex items-center gap-2 text-sm text-ink-2">
        <SampleTag />
        Tampilan aplikasi dengan data contoh
      </p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {/* Saran rencana */}
        <section aria-label="Contoh hasil check-in" className="card p-5">
          <CardTitle icon={<IconBrain />} tone="orange" title="Saran untuk malam ini" sub="Hasil check-in" />
          <div className="mt-5 flex items-end justify-between gap-2">
            <p className="text-3xl font-extrabold leading-tight tracking-tight text-berat">Rencana paling ringan</p>
            <p className="shrink-0 pb-1 text-sm font-semibold text-ink-2">{c.poin} dari 3 tanda lelah</p>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-1.5" aria-hidden>
            <span className="h-2 rounded-full bg-mist" />
            <span className="h-2 rounded-full bg-mist" />
            <span className={`h-2 rounded-full ${TONE.orange.bar}`} />
          </div>
          <dl className="mt-4 space-y-2 text-sm">
            {[
              ["Tidur", formatHours(c.tidurJam)],
              ["Stres", `${c.stres} dari 5`],
              ["Reaksi", `+${c.selisihPct}% dari biasanya`],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3">
                <dt className="text-ink-2">{k}</dt>
                <dd className="font-semibold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Timer */}
        <section aria-label="Contoh timer sesi" className="card flex flex-col p-5">
          <CardTitle icon={<IconTimer />} tone="blue" title="Timer sesi" sub="Sesi 2 dari 4" />
          <p className="mt-5 text-4xl font-extrabold tabular-nums tracking-tight">18:42</p>
          <p className="text-xs text-ink-2">sisa waktu sesi</p>
          <p className="mt-3 truncate text-sm font-medium text-ink">{sesi[1]?.kind === "sesi" ? sesi[1].tugas : ""}</p>
          <ProgressBar value={6} max={25} tone="blue" label="Waktu sesi berjalan" className="mt-auto h-2.5" />
          <p className="mt-2 text-xs text-ink-2">Jeda 15 menit setelah sesi ini</p>
        </section>

        {/* Rencana */}
        <section aria-label="Contoh rencana malam ini" className="card p-5 sm:col-span-2">
          <CardTitle
            icon={<IconRencana />}
            tone="blue"
            title="Rencana malam ini"
            sub={`${sesi.length} sesi 25 menit, berhenti ${idTime(plan.jamBerhenti)}`}
          />
          <ol className="mt-4 space-y-2">
            {sesi.map((s, i) =>
              s.kind === "sesi" ? (
                <li key={i} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5">
                  <span className="w-11 shrink-0 text-sm font-semibold tabular-nums">{idTime(s.mulai)}</span>
                  <span className="min-w-0 flex-1 truncate text-sm">{s.tugas}</span>
                  {i === 0 ? (
                    <span className="shrink-0 rounded-md bg-green-50 px-2 py-0.5 text-xs font-semibold text-green-700">Selesai</span>
                  ) : i === 1 ? (
                    <span className="shrink-0 rounded-md bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700">Berjalan</span>
                  ) : (
                    <span className="shrink-0 text-xs text-ink-2">25 mnt</span>
                  )}
                </li>
              ) : null,
            )}
          </ol>
          <p className="mt-3 flex items-center gap-3 px-3">
            <span className="w-11 shrink-0 text-sm font-bold tabular-nums">{idTime(plan.jamBerhenti)}</span>
            <span aria-hidden className="h-0.5 flex-1 rounded bg-lamp" />
            <span className="text-sm font-semibold text-amber-700">Jam berhenti</span>
          </p>
          <p className="mt-3 text-sm text-ink-2">Ditunda: Rangkuman Sejarah bab 4, tenggatnya Senin depan</p>
        </section>
      </div>
    </div>
  );
}

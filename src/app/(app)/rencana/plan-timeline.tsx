"use client";

import { IconCoffee, IconMinus, IconPlus, IconUndo } from "@/components/app/icons";
import { fromMin, idTime } from "@/lib/time";

export type TimelineSesi = {
  key: string;
  tugas: string;
  alasan: string;
  start: number; // menit pada garis waktu (boleh ≥ 1440)
  durasi: number;
  lewat?: boolean; // melewati jam berhenti
};

/** Strip malam: dari jam sekarang sampai jam berhenti, sesi digambar proporsional. */
export function NightStrip({ nowMin, stopMin, sesi }: { nowMin: number; stopMin: number; sesi: TimelineSesi[] }) {
  const end = Math.max(stopMin, ...sesi.map((s) => s.start + s.durasi)) + 15;
  const start = Math.min(nowMin, ...sesi.map((s) => s.start));
  const span = Math.max(end - start, 60);
  const pct = (m: number) => ((m - start) / span) * 100;
  const total = sesi.reduce((a, s) => a + s.durasi, 0);
  return (
    <div className="rounded-xl border border-line bg-slate-50 p-3">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-semibold text-ink">
          {sesi.length} sesi · <span className="tabular-nums">{total}</span> menit belajar
        </span>
        <span className="text-xs text-ink-2">
          <span aria-hidden className="mr-1 inline-block size-2 rounded-full bg-amber-500 align-middle" />
          Jam berhenti
        </span>
      </div>
      <div className="relative mt-2.5 h-8 overflow-hidden rounded-lg bg-white ring-1 ring-line" aria-hidden>
        {sesi.map((s) => (
          <div
            key={s.key}
            className={`absolute inset-y-1 rounded-md transition-all duration-300 ${s.lewat ? "bg-red-500" : "bg-iris"}`}
            style={{ left: `calc(${pct(s.start)}% + 1px)`, width: `calc(${(s.durasi / span) * 100}% - 2px)` }}
          />
        ))}
        <div className="absolute inset-y-0 right-0 bg-slate-900/[0.06]" style={{ left: `${pct(stopMin)}%` }} />
        <div className="absolute inset-y-0 w-0.5 bg-amber-500" style={{ left: `${pct(stopMin)}%` }} />
      </div>
      <div className="mt-1.5 flex justify-between text-xs tabular-nums text-ink-2">
        <span>Sekarang {idTime(fromMin(nowMin))}</span>
        <span>Berhenti {idTime(fromMin(stopMin))}</span>
      </div>
    </div>
  );
}

export function Timeline({
  sesi,
  stopMin,
  batas,
  onDurasi,
  onPindah,
  dariAI = false,
}: {
  sesi: TimelineSesi[];
  stopMin: number;
  batas?: number;
  /** Alasan tiap sesi ditulis AI: beri label supaya jelas siapa penulisnya. */
  dariAI?: boolean;
  onDurasi?: (key: string, durasi: number) => void;
  onPindah?: (key: string) => void;
}) {
  const editable = Boolean(onDurasi);
  return (
    <ol className="space-y-2">
      {sesi.map((s, i) => {
        const prev = sesi[i - 1];
        const gap = prev ? s.start - (prev.start + prev.durasi) : 0;
        return (
          <li key={s.key} className="space-y-2">
            {prev && gap > 0 && (
              <div className="grid grid-cols-[3.5rem_1fr] items-center gap-3">
                <span className="text-[13px] tabular-nums text-ink-2">{idTime(fromMin(prev.start + prev.durasi))}</span>
                <p className="flex items-center gap-2 rounded-lg bg-green-50 px-3 py-2 text-[13px] text-green-800">
                  <IconCoffee className="size-4 shrink-0 text-green-600" />
                  Jeda {gap} menit, jauh dari layar
                </p>
              </div>
            )}
            <div className="grid grid-cols-[3.5rem_1fr] gap-3">
              <span className="pt-3.5 text-[13px] font-bold tabular-nums text-ink">{idTime(fromMin(s.start))}</span>
              <div
                className={`rounded-xl border px-4 py-3 transition-colors ${
                  s.lewat ? "border-l-4 border-red-200 border-l-red-500 bg-red-50" : "border-line bg-white"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="font-semibold leading-snug text-ink">{s.tugas}</p>
                  {!editable && (
                    <span className="shrink-0 rounded-md bg-sky px-2 py-0.5 text-xs font-semibold tabular-nums text-iris">
                      {s.durasi} mnt
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[13px] leading-relaxed text-ink-2">
                  {dariAI && <span className="mr-1.5 rounded bg-sky px-1.5 py-px text-[11px] font-bold text-iris">Alasan AI</span>}
                  {s.alasan}
                </p>
                {s.lewat && <p className="mt-1.5 text-[13px] font-semibold text-red-600">Selesai setelah jam berhenti. Kurangi durasinya atau tunda sesi ini.</p>}
                {editable && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                    <div className="flex items-center gap-1" role="group" aria-label={`Durasi ${s.tugas}`}>
                      <StepBtn label="Kurangi 5 menit" disabled={s.durasi <= 5} onClick={() => onDurasi!(s.key, s.durasi - 5)}>
                        <IconMinus />
                      </StepBtn>
                      <span className="w-16 text-center text-sm font-semibold tabular-nums" aria-live="polite">
                        {s.durasi} mnt
                      </span>
                      <StepBtn
                        label="Tambah 5 menit"
                        disabled={batas !== undefined && s.durasi + 5 > batas}
                        onClick={() => onDurasi!(s.key, s.durasi + 5)}
                      >
                        <IconPlus />
                      </StepBtn>
                      {batas !== undefined && s.durasi >= batas && <span className="ml-1 text-xs text-ink-2">Maks. {batas}</span>}
                    </div>
                    <button
                      type="button"
                      onClick={() => onPindah!(s.key)}
                      className="h-11 rounded-lg px-3 text-sm font-medium text-ink-2 transition-colors hover:bg-mist hover:text-ink"
                    >
                      Tunda sesi ini
                    </button>
                  </div>
                )}
              </div>
            </div>
          </li>
        );
      })}
      <li className="grid grid-cols-[3.5rem_1fr] items-center gap-3 pt-2">
        <span className="text-[13px] font-bold tabular-nums text-ink">{idTime(fromMin(stopMin))}</span>
        <div className="flex items-center gap-2">
          <span className="h-0.5 flex-1 rounded bg-amber-500" aria-hidden />
          <span className="text-sm font-semibold text-amber-700">Jam berhenti</span>
        </div>
      </li>
    </ol>
  );
}

function StepBtn({ children, label, disabled, onClick }: { children: React.ReactNode; label: string; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-11 place-items-center rounded-lg border border-line bg-white text-ink transition-colors hover:border-iris hover:text-iris disabled:cursor-not-allowed disabled:opacity-35"
    >
      {children}
    </button>
  );
}

export function DeferredList({
  items,
  onKembali,
}: {
  items: { key: string; tugas: string; alasan: string; bisaKembali?: boolean }[];
  onKembali?: (key: string) => void;
}) {
  if (items.length === 0) return <p className="text-sm text-ink-2">Tidak ada tugas yang ditunda.</p>;
  return (
    <ul className="space-y-2">
      {items.map((d) => (
        <li key={d.key} className="flex items-start justify-between gap-3 rounded-xl border border-line bg-slate-50 px-4 py-3">
          <div className="min-w-0">
            <p className="font-semibold leading-snug text-ink">{d.tugas}</p>
            <p className="mt-0.5 text-[13px] leading-relaxed text-ink-2">{d.alasan}</p>
          </div>
          {d.bisaKembali && onKembali && (
            <button
              type="button"
              onClick={() => onKembali(d.key)}
              className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-iris transition-colors hover:bg-iris/5"
            >
              <IconUndo className="size-4" />
              Kembalikan ke jadwal
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

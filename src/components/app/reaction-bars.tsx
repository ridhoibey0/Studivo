import { REACTION } from "@/lib/fatigue";

/** Delapan batang waktu reaksi dengan garis reaksi biasa. Batang ≥500 ms ditandai lambat. */
export function ReactionBars({ trials, baselineMs, medianMs }: { trials: number[]; baselineMs: number | null; medianMs: number }) {
  const max = Math.max(600, ...trials, baselineMs ?? 0) * 1.08;
  const pct = (v: number) => `${(v / max) * 100}%`;
  return (
    <figure>
      <div
        role="img"
        aria-label={`Waktu reaksi ${trials.length} percobaan: ${trials.join(", ")} milidetik. Nilai tengah ${medianMs} ms${
          baselineMs ? `, reaksi biasamu ${baselineMs} ms` : ""
        }.`}
        className="relative h-40"
      >
        {/* garis 500 ms */}
        <div className="absolute inset-x-0 border-t border-dotted border-berat/50" style={{ bottom: pct(REACTION.slowMs) }}>
          <span className="absolute -top-5 right-0 text-[11px] font-medium text-berat">500 ms</span>
        </div>
        {baselineMs && (
          <div className="absolute inset-x-0 z-10 border-t-[1.5px] border-dashed border-ink/70" style={{ bottom: pct(baselineMs) }}>
            <span className="absolute -top-5 left-0 bg-white pr-1 text-[11px] font-medium text-ink">biasanya {baselineMs}</span>
          </div>
        )}
        <div className="absolute inset-0 flex items-end gap-1.5 sm:gap-2">
          {trials.map((t, i) => (
            <div
              key={i}
              className={`flex-1 rounded-t-md ${t >= REACTION.slowMs ? "bg-berat" : "bg-iris"}`}
              style={{ height: pct(t) }}
            />
          ))}
        </div>
      </div>
      <figcaption className="mt-2 flex justify-between text-xs tabular-nums text-ink-2">
        <span>Percobaan 1</span>
        <span>Oranye: lambat, 500 ms atau lebih</span>
        <span>{trials.length}</span>
      </figcaption>
    </figure>
  );
}

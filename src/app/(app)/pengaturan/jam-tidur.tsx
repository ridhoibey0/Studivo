"use client";

import { useActionState, useId, useState } from "react";
import { SubmitButton } from "@/components/app/field";
import { IconMoon } from "@/components/app/icons";
import { CardTitle } from "@/components/ui";
import { jamBerhentiDari, PERSIAPAN_TIDUR_MIN, TARGET_TIDUR_PILIHAN } from "@/lib/fatigue";
import { fromMin, idTime } from "@/lib/time";
import { simpanJamTidur } from "./actions";

const JAM_BANGUN = Array.from({ length: 21 }, (_, i) => fromMin(4 * 60 + i * 15)); // 04.00 sampai 09.00
const jamTeks = (menit: number) => `${String(menit / 60).replace(".", ",")} jam`;

const selectCls =
  "mt-1.5 h-11 w-full rounded-xl border border-line bg-white px-3 text-base font-semibold tabular-nums outline-none focus:border-iris focus:ring-4 focus:ring-iris/15";

export function JamTidur({ jamBangun, targetTidurMenit }: { jamBangun: string | null; targetTidurMenit: number }) {
  const [bangun, setBangun] = useState(jamBangun ?? "06:00");
  const [target, setTarget] = useState(targetTidurMenit);
  const [state, action, pending] = useActionState(simpanJamTidur, undefined);
  const idBangun = useId();
  const idTarget = useId();
  const berubah = bangun !== jamBangun || target !== targetTidurMenit;

  return (
    <section id="tidur" aria-labelledby="tidur-judul" className="card scroll-mt-24 p-6 md:col-span-2">
      <CardTitle id="tidur-judul" icon={<IconMoon />} tone="violet" title="Jam tidur" sub="Dipakai untuk menghitung jam berhenti belajar" />
      <form action={action} className="mt-5 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div>
          <label htmlFor={idBangun} className="block text-sm font-semibold">
            Biasanya bangun pukul
          </label>
          <select id={idBangun} name="jamBangun" value={bangun} onChange={(e) => setBangun(e.target.value)} className={selectCls}>
            {JAM_BANGUN.map((j) => (
              <option key={j} value={j}>
                {idTime(j)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={idTarget} className="block text-sm font-semibold">
            Ingin tidur selama
          </label>
          <select
            id={idTarget}
            name="targetTidurMenit"
            value={target}
            onChange={(e) => setTarget(Number(e.target.value))}
            className={selectCls}
          >
            {TARGET_TIDUR_PILIHAN.map((m) => (
              <option key={m} value={m}>
                {jamTeks(m)}
              </option>
            ))}
          </select>
        </div>
        <SubmitButton pending={pending} pendingText="Menyimpan…" disabled={!berubah && jamBangun !== null}>
          Simpan jam tidur
        </SubmitButton>
      </form>
      <p className="mt-4 rounded-xl bg-mist p-4 text-sm leading-relaxed text-ink-2">
        Jam berhenti belajar jadi{" "}
        <b className="text-lg font-extrabold tabular-nums text-ink">{idTime(jamBerhentiDari(bangun, target))}</b>: bangun{" "}
        {idTime(bangun)} dikurangi {jamTeks(target)} tidur dan {PERSIAPAN_TIDUR_MIN} menit bersiap tidur. Kamu tetap bisa
        menggantinya tiap malam di halaman rencana.
      </p>
      {state?.error && (
        <p role="alert" className="mt-3 text-sm font-medium text-tinggi">
          {state.error}
        </p>
      )}
      {state?.ok && !berubah && (
        <p role="status" className="mt-3 text-sm font-medium text-rendah">
          Tersimpan. Rencana berikutnya memakai jam ini.
        </p>
      )}
    </section>
  );
}

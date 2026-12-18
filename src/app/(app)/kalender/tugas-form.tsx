"use client";

import { useActionState, useEffect, useId, useRef, useState, useTransition } from "react";
import { Field, Spinner, SubmitButton } from "@/components/app/field";
import { IconCheck, IconTrash, IconUndo } from "@/components/app/icons";
import { btn } from "@/components/ui";
import { ESTIMASI_PILIHAN } from "@/lib/plan/tugas";
import { hapusTugas, tambahTugas, ubahStatusTugas, type TambahState } from "./actions";

const lama = (m: number) => (m < 60 ? `${m} menit` : m % 60 ? `${Math.floor(m / 60)} jam ${m % 60} menit` : `${m / 60} jam`);

const kotak =
  "h-11 w-full rounded-xl border border-line bg-white px-3.5 text-[15px] outline-none transition-[border-color,box-shadow] focus:border-iris focus:ring-4 focus:ring-iris/15";

/** Tambah tugas dengan tenggat, termasuk untuk minggu depan. */
export function TambahTugasForm({ hariIni }: { hariIni: string }) {
  const [state, action, pending] = useActionState<TambahState, FormData>(tambahTugas, undefined);
  const form = useRef<HTMLFormElement>(null);
  const ids = { tanggal: useId(), jam: useId(), estimasi: useId(), status: useId() };
  useEffect(() => {
    if (state?.ok) form.current?.reset();
  }, [state]);

  return (
    <form ref={form} action={action} className="space-y-4" aria-describedby={ids.status}>
      <Field
        label="Nama tugas"
        name="judul"
        required
        minLength={2}
        maxLength={80}
        placeholder="Misalnya: UAS Kalkulus"
        error={state?.field === "judul" ? state.error : undefined}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={ids.tanggal} className="text-sm font-semibold text-ink">
            Tanggal tenggat
          </label>
          <input
            id={ids.tanggal}
            name="tanggal"
            type="date"
            min={hariIni}
            aria-invalid={state?.field === "tanggal" || undefined}
            className={`${kotak} mt-1.5`}
          />
        </div>
        <div>
          <label htmlFor={ids.jam} className="text-sm font-semibold text-ink">
            Jam tenggat
          </label>
          <input id={ids.jam} name="jam" type="time" defaultValue="23:59" className={`${kotak} mt-1.5`} />
        </div>
      </div>
      <div>
        <label htmlFor={ids.estimasi} className="text-sm font-semibold text-ink">
          Perkiraan durasi
        </label>
        <select id={ids.estimasi} name="estimasi" defaultValue={60} className={`${kotak} mt-1.5`}>
          {ESTIMASI_PILIHAN.map((m) => (
            <option key={m} value={m}>
              {lama(m)}
            </option>
          ))}
        </select>
      </div>
      <p className="text-[13px] text-ink-2">Tanpa tanggal, tugas tetap tercatat tapi tidak muncul di kalender.</p>
      <SubmitButton pending={pending} pendingText="Menambahkan tugas…" className="w-full">
        Tambah ke kalender
      </SubmitButton>
      <p
        id={ids.status}
        role={state?.error ? "alert" : "status"}
        className={`text-[13px] ${state?.error ? "font-medium text-tinggi" : "text-green-700"}`}
      >
        {state?.error ?? (state?.ok ? "Tugas ditambahkan." : "")}
      </p>
    </form>
  );
}

/** Tandai selesai, aktifkan lagi, atau hapus satu tugas. Hapus butuh konfirmasi kedua. */
export function AksiTugas({ id, judul, selesai }: { id: string; judul: string; selesai: boolean }) {
  const [pending, start] = useTransition();
  const [yakin, setYakin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const jalankan = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      setError(null);
      const r = await fn();
      if (!r.ok) setError(r.error ?? "Perubahan belum tersimpan. Coba lagi.");
    });

  return (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      {yakin ? (
        <>
          <button type="button" disabled={pending} onClick={() => jalankan(() => hapusTugas(id))} className={btn("danger", "sm")}>
            {pending && <Spinner />}
            Ya, hapus tugas
          </button>
          <button type="button" disabled={pending} onClick={() => setYakin(false)} className={btn("ghost", "sm")}>
            Batal
          </button>
        </>
      ) : (
        <>
          <button
            type="button"
            disabled={pending}
            onClick={() => jalankan(() => ubahStatusTugas(id, !selesai))}
            className={btn(selesai ? "ghost" : "soft", "sm")}
          >
            {pending ? <Spinner /> : selesai ? <IconUndo className="size-4" /> : <IconCheck className="size-4" />}
            {selesai ? "Aktifkan lagi" : "Tandai selesai"}
            <span className="sr-only">: {judul}</span>
          </button>
          <button type="button" disabled={pending} onClick={() => setYakin(true)} aria-label={`Hapus ${judul}`} className={btn("ghost", "sm", "px-2.5")}>
            <IconTrash className="size-4" />
          </button>
        </>
      )}
      {error && (
        <p role="alert" className="w-full text-right text-[13px] font-medium text-tinggi">
          {error}
        </p>
      )}
    </div>
  );
}

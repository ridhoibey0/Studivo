"use client";

import { useActionState, useId, useState } from "react";
import { SubmitButton } from "@/components/app/field";
import { IconTrash } from "@/components/app/icons";
import { CardTitle, btn } from "@/components/ui";
import { hapusSemuaData } from "./actions";

export function DeleteData({ isDemo }: { isDemo: boolean }) {
  const [open, setOpen] = useState(false);
  const [teks, setTeks] = useState("");
  const [state, action, pending] = useActionState(hapusSemuaData, undefined);
  const inputId = useId();

  return (
    <section aria-labelledby="hapus-judul" className="card border-red-200 p-6">
      <CardTitle id="hapus-judul" icon={<IconTrash />} tone="red" title="Hapus semua data saya" sub="Tidak bisa dibatalkan" />
      <p className="mt-4 text-sm leading-relaxed text-ink-2">
        Akun, semua check-in, rencana, tugas, rekap timer, dan umpan balik akan terhapus permanen.
      </p>
      {isDemo ? (
        <p className="mt-3 text-sm text-ink-2">Akun demo dipakai bersama, jadi datanya tidak bisa dihapus dari sini.</p>
      ) : !open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={btn("secondary", "md", "mt-4 border-red-200 text-red-600 hover:border-red-300 hover:bg-red-50")}
        >
          <IconTrash />
          Hapus semua data
        </button>
      ) : (
        <form action={action} className="mt-4 space-y-3">
          <label htmlFor={inputId} className="block text-sm">
            Ketik <b>HAPUS</b> untuk melanjutkan
          </label>
          <input
            id={inputId}
            name="konfirmasi"
            value={teks}
            onChange={(e) => setTeks(e.target.value)}
            autoComplete="off"
            className="h-11 w-full max-w-xs rounded-xl border border-line bg-white px-4 font-semibold tracking-wide outline-none focus:border-tinggi focus:ring-4 focus:ring-tinggi/10"
          />
          {state?.error && <p role="alert" className="text-sm font-medium text-tinggi">{state.error}</p>}
          <div className="flex flex-wrap gap-2">
            <SubmitButton pending={pending} pendingText="Menghapus…" disabled={teks !== "HAPUS"} variant="danger">
              Hapus permanen
            </SubmitButton>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setTeks("");
              }}
              className={btn("secondary", "lg")}
            >
              Batal
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

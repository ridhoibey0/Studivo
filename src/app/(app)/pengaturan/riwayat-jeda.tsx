"use client";

import { useActionState, useState } from "react";
import { Spinner } from "@/components/app/field";
import { btn } from "@/components/ui";
import { hapusRiwayatJeda } from "./actions";

/** Baris di kartu data: hapus riwayat kegiatan jeda saja, tanpa menyentuh data lain. */
export function RiwayatJeda({ jumlah, isDemo }: { jumlah: number; isDemo: boolean }) {
  const [yakin, setYakin] = useState(false);
  const [state, action, pending] = useActionState(hapusRiwayatJeda, undefined);
  const kosong = jumlah === 0 || state?.ok;

  return (
    <div className="mt-3 flex flex-col gap-3 rounded-xl bg-mist p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-sm font-semibold">Riwayat kegiatan jeda</p>
        <p className="mt-0.5 text-[13px] leading-relaxed text-ink-2">
          {kosong
            ? "Belum ada riwayat. Saran jeda hanya memakai hasil check-in malam itu."
            : `Kegiatan jeda yang kamu tandai dan nilainya, dari ${jumlah} malam. Dipakai untuk mengurutkan saran jeda.`}
        </p>
        {state?.ok && (
          <p role="status" className="mt-1 text-[13px] font-medium text-green-700">
            Riwayat jeda dihapus.
          </p>
        )}
        {state?.error && (
          <p role="alert" className="mt-1 text-[13px] font-medium text-tinggi">
            {state.error}
          </p>
        )}
      </div>
      {!kosong && !isDemo && (
        <form action={action} className="flex shrink-0 flex-wrap gap-2">
          {yakin ? (
            <>
              {/* key berbeda: tanpa ini React memakai ulang elemen tombol "Hapus riwayat jeda" dan mengubahnya
                  jadi submit di tengah klik yang sama, sehingga form langsung terkirim tanpa konfirmasi. */}
              <button key="konfirmasi" type="submit" disabled={pending} aria-busy={pending || undefined} className={btn("danger", "md")}>
                {pending && <Spinner />}
                {pending ? "Menghapus…" : "Ya, hapus riwayat"}
              </button>
              <button type="button" onClick={() => setYakin(false)} className={btn("ghost", "md")}>
                Batal
              </button>
            </>
          ) : (
            <button key="mulai" type="button" onClick={() => setYakin(true)} className={btn("secondary", "md")}>
              Hapus riwayat jeda
            </button>
          )}
        </form>
      )}
    </div>
  );
}

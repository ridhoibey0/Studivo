"use client";

import { useEffect, useRef, useState } from "react";
import { btn } from "@/components/ui";

const PUTARAN = 3;
const DETIK = 20;

type Status = { jalan: boolean; putaran: number; sisa: number; selesai: boolean };
const AWAL: Status = { jalan: false, putaran: 1, sisa: DETIK, selesai: false };

function maju(s: Status): Status {
  if (!s.jalan) return s;
  if (s.sisa > 1) return { ...s, sisa: s.sisa - 1 };
  if (s.putaran >= PUTARAN) return { ...s, jalan: false, selesai: true };
  return { ...s, putaran: s.putaran + 1, sisa: DETIK };
}

/**
 * Panduan istirahat mata: 3 putaran 20 detik melihat benda yang jauh.
 * Hanya hitungan dan teks, tanpa animasi, jadi aman untuk pengaturan kurangi gerak.
 */
export function PanduMata({ onSelesai }: { onSelesai: () => void }) {
  const [s, setS] = useState<Status>(AWAL);
  const lapor = useRef(onSelesai);
  useEffect(() => {
    lapor.current = onSelesai;
  }, [onSelesai]);

  useEffect(() => {
    if (!s.jalan) return;
    const id = setInterval(() => setS(maju), 1000);
    return () => clearInterval(id);
  }, [s.jalan]);

  // Tandai kegiatan sekali, setelah putaran terakhir habis.
  useEffect(() => {
    if (s.selesai) lapor.current();
  }, [s.selesai]);

  if (s.selesai) {
    return (
      <p role="status" className="text-sm font-medium text-green-800">
        Tiga putaran selesai. Kedipkan mata pelan beberapa kali.
      </p>
    );
  }

  if (!s.jalan) {
    return (
      <button type="button" onClick={() => setS({ ...AWAL, jalan: true })} className={btn("secondary", "md")}>
        Mulai panduan, {PUTARAN} × {DETIK} detik
      </button>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-4 rounded-xl bg-teal-50 px-4 py-3">
      <p className="w-10 text-3xl font-extrabold tabular-nums text-teal-800" aria-hidden>
        {s.sisa}
      </p>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-teal-900" aria-live="polite">
          Putaran {s.putaran} dari {PUTARAN}: lihat benda yang jauh
        </p>
        <p className="text-xs text-teal-800">Jangan lihat layar sampai hitungan habis.</p>
      </div>
      <button type="button" onClick={() => setS(AWAL)} className={btn("ghost", "md")}>
        Berhenti
      </button>
    </div>
  );
}

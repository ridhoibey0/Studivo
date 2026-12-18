"use client";

import Link from "next/link";
import { useId, useState, useTransition } from "react";
import { Spinner } from "@/components/app/field";
import { IconCheck, IconCoffee, IconEye, IconList, IconMoon, IconTarget } from "@/components/app/icons";
import { Alert, CardTitle, IconChip, btn, type Tone } from "@/components/ui";
import type { Rekap, SesiAktual, StatusSesi } from "@/lib/plan/timer";
import { ALASAN_TIDAK, labelAlasan, type AlasanTidak } from "@/lib/plan/umpan";
import { idTime } from "@/lib/time";
import { kirimUmpanBalik } from "./actions";

export type FeedbackAwal = { membantu: boolean; catatan: string | null; alasan: AlasanTidak | null; sesiSelesai: number };

const MAKS = 280;

const PILIHAN = [
  { nilai: true, judul: "Membantu", sub: "Urutan dan panjang sesinya cocok untuk malam ini." },
  { nilai: false, judul: "Tidak membantu", sub: "Ada yang kurang pas. Pilih alasannya supaya rencana besok menyesuaikan." },
] as const;

/** Apa yang berubah di rencana berikutnya, per alasan. Sama dengan aturan di lib/plan/umpan.ts. */
const AKIBAT: Record<AlasanTidak, string> = {
  terlalu_panjang: "Rencana berikutnya memakai sesi yang lebih pendek.",
  terlalu_pendek: "Rencana berikutnya memakai panjang sesi penuh, tetap dalam batas rencanamu.",
  urutan: "Saat menyusun rencana berikutnya, kamu bisa menandai tugas yang mau dikerjakan dulu.",
  terlalu_banyak: "Rencana berikutnya memakai mode cukup: hanya tugas dengan tenggat 24 jam ke depan.",
};

export function UmpanBalik({
  planId,
  sesiTotal,
  tuntas,
  awal,
  rekap,
  onLanjut,
  onUlang,
}: {
  planId: string;
  sesiTotal: number;
  tuntas: number;
  awal: FeedbackAwal | null;
  rekap: Rekap | null;
  onLanjut?: () => void;
  onUlang: () => void;
}) {
  const [terkirim, setTerkirim] = useState<FeedbackAwal | null>(awal);
  const [edit, setEdit] = useState(!awal);
  const [pilihan, setPilihan] = useState<boolean | null>(awal?.membantu ?? null);
  const [catatan, setCatatan] = useState(awal?.catatan ?? "");
  const [alasan, setAlasan] = useState<AlasanTidak | null>(awal?.alasan ?? null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const ids = { catatan: useId(), hint: useId(), err: useId(), alasan: useId() };

  function kirim() {
    if (pilihan === null) return;
    setError(null);
    const alasanKirim = pilihan ? null : alasan;
    startTransition(async () => {
      const res = await kirimUmpanBalik({
        planId,
        membantu: pilihan,
        catatan: catatan.trim() || undefined,
        alasan: alasanKirim,
        sesiSelesai: tuntas,
      });
      if (!res.ok) return setError(res.error);
      setTerkirim({ membantu: pilihan, catatan: catatan.trim() || null, alasan: alasanKirim, sesiSelesai: tuntas });
      setEdit(false);
    });
  }

  const ringkasan = sesiTotal === 0 ? "Rencana ini tidak punya sesi." : `Kamu menuntaskan ${tuntas} dari ${sesiTotal} sesi.`;

  return (
    <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
      <section id="umpan-balik" aria-labelledby="ub-judul" className="card scroll-mt-24 p-6 sm:p-8">
        <CardTitle icon={<IconMoon />} tone="violet" title="Malam ini selesai" sub={ringkasan} />
        {rekap && <RekapStrip rekap={rekap} />}
        {rekap?.sesi && rekap.sesi.length > 0 && <SesiMalamIni sesi={rekap.sesi} />}

        <div className="mt-7 border-t border-line pt-7">
          {terkirim && !edit ? (
            <div aria-live="polite">
              <p className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-2.5 py-1 text-xs font-semibold text-green-700">
                <IconCheck className="size-3.5" />
                Umpan balik tersimpan
              </p>
              <h2 id="ub-judul" className="mt-3 text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">
                Kamu menilai rencana ini {terkirim.membantu ? "membantu" : "tidak membantu"}.
              </h2>
              {!terkirim.membantu && terkirim.alasan && (
                <p className="mt-3 text-[15px] leading-relaxed text-ink">
                  Alasannya: {labelAlasan(terkirim.alasan)?.toLowerCase()}. {AKIBAT[terkirim.alasan]}
                </p>
              )}
              {terkirim.catatan && (
                <blockquote className="mt-4 rounded-xl border-l-4 border-iris bg-mist px-4 py-3 text-[15px] leading-relaxed text-ink">
                  {terkirim.catatan}
                </blockquote>
              )}
              <p className="mt-4 max-w-prose text-sm leading-relaxed text-ink-2">
                Penilaian ini tampil di dashboard, jadi kamu bisa melihat rencana mana yang cocok untukmu.
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                <Link href="/dashboard" className={btn("primary", "lg")}>
                  Lihat dashboard
                </Link>
                <button type="button" onClick={() => setEdit(true)} className={btn("secondary", "lg")}>
                  Ubah jawaban
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                kirim();
              }}
              aria-busy={pending}
            >
              <h2 id="ub-judul" className="text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">
                Rencana malam ini membantu?
              </h2>
              <p className="mt-1.5 text-sm text-ink-2">Jawabanmu muncul di dashboard bersama hasil check-in.</p>

              <fieldset className="mt-6">
                <legend className="sr-only">Penilaian rencana</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {PILIHAN.map((p) => {
                    const aktif = pilihan === p.nilai;
                    return (
                      <label
                        key={String(p.nilai)}
                        className={`relative flex min-h-24 cursor-pointer flex-col justify-center rounded-xl border-2 px-4 py-4 transition-colors has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-iris/20 ${
                          aktif ? "border-iris bg-sky" : "border-line bg-white hover:border-iris/40"
                        }`}
                      >
                        <input type="radio" name="membantu" className="sr-only" checked={aktif} onChange={() => setPilihan(p.nilai)} />
                        <span className="flex items-center justify-between gap-3">
                          <span className="text-base font-bold">{p.judul}</span>
                          <span
                            aria-hidden
                            className={`grid size-5 place-items-center rounded-full ${aktif ? "bg-iris text-white" : "border-2 border-line"}`}
                          >
                            {aktif && <IconCheck className="size-3" />}
                          </span>
                        </span>
                        <span className="mt-1 text-[13px] leading-snug text-ink-2">{p.sub}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              {pilihan === false && (
                <fieldset className="mt-5" aria-describedby={ids.alasan}>
                  <legend className="text-sm font-semibold">
                    Apa yang kurang pas? <span className="font-normal text-ink-2">(pilih satu, boleh dilewati)</span>
                  </legend>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {ALASAN_TIDAK.map((a) => {
                      const aktif = alasan === a.nilai;
                      return (
                        <button
                          key={a.nilai}
                          type="button"
                          aria-pressed={aktif}
                          onClick={() => setAlasan(aktif ? null : a.nilai)}
                          className={`min-h-11 rounded-full border px-4 text-sm font-semibold transition-colors ${
                            aktif ? "border-iris bg-iris text-white hover:bg-iris-2" : "border-line bg-white text-ink hover:border-iris/40"
                          }`}
                        >
                          {aktif && <IconCheck className="-ml-1 mr-1.5 inline size-3.5 align-[-2px]" />}
                          {a.label}
                        </button>
                      );
                    })}
                  </div>
                  <p id={ids.alasan} className="mt-2 text-[13px] leading-relaxed text-ink-2" aria-live="polite">
                    {alasan ? AKIBAT[alasan] : "Kalau dipilih, rencana besok menyesuaikan. Kamu tetap bisa mematikannya di halaman rencana."}
                  </p>
                </fieldset>
              )}

              <label htmlFor={ids.catatan} className="mt-6 block text-sm font-semibold">
                Catatan <span className="font-normal text-ink-2">(boleh dikosongkan)</span>
              </label>
              <textarea
                id={ids.catatan}
                value={catatan}
                onChange={(e) => setCatatan(e.target.value.slice(0, MAKS))}
                rows={3}
                placeholder="Contoh: sesi Kimia kurang panjang."
                aria-describedby={`${ids.hint}${error ? ` ${ids.err}` : ""}`}
                className="mt-2 w-full resize-y rounded-xl border border-line bg-white px-4 py-3 text-[15px] leading-relaxed outline-none transition-[border-color,box-shadow] placeholder:text-slate-400 focus:border-iris focus:ring-4 focus:ring-iris/15"
              />
              <p id={ids.hint} className="mt-1.5 flex justify-between gap-4 text-xs text-ink-2">
                <span>Hanya tersimpan di akunmu. Tidak dikirim ke AI.</span>
                <span className="shrink-0 tabular-nums">
                  {catatan.length}/{MAKS}
                </span>
              </p>

              {error && (
                <Alert tone="red" role="alert" className="mt-4">
                  <span id={ids.err}>{error}</span>
                </Alert>
              )}

              <div className="mt-6 flex flex-wrap gap-2">
                <button type="submit" disabled={pilihan === null || pending} className={btn("primary", "lg")}>
                  {pending && <Spinner />}
                  {pending ? "Menyimpan…" : "Kirim umpan balik"}
                </button>
                {terkirim && (
                  <button
                    type="button"
                    onClick={() => {
                      setPilihan(terkirim.membantu);
                      setCatatan(terkirim.catatan ?? "");
                      setAlasan(terkirim.alasan);
                      setEdit(false);
                    }}
                    className={btn("ghost", "lg")}
                  >
                    Batal
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      </section>

      <aside className="flex flex-col gap-5">
        <section aria-labelledby="ub-lanjut" className="card p-5 sm:p-6">
          <CardTitle
            id="ub-lanjut"
            icon={<IconList />}
            tone="blue"
            title={onLanjut ? "Masih ada sesi tersisa" : "Selesai untuk malam ini"}
            sub={
              onLanjut
                ? "Lanjutkan kalau belum lewat jam berhenti. Berhenti di sini juga tidak apa-apa."
                : "Tugas yang ditunda tetap tercatat untuk malam berikutnya."
            }
          />
          <div className="mt-5 grid gap-2">
            {onLanjut ? (
              <button type="button" onClick={onLanjut} className={btn("secondary", "md", "w-full")}>
                Lanjutkan sesi
              </button>
            ) : (
              <button type="button" onClick={onUlang} className={btn("secondary", "md", "w-full")}>
                Jalankan timer dari awal
              </button>
            )}
            <Link href="/rencana" className={btn("ghost", "md", "w-full")}>
              Lihat rencana
            </Link>
          </div>
        </section>
      </aside>
    </div>
  );
}

/** Angka dari timer malam ini. Semuanya hitungan nyata, tanpa skor gabungan. */
function RekapStrip({ rekap }: { rekap: Rekap }) {
  const item: { label: string; nilai: string; icon: React.ReactNode; tone: Tone }[] = [
    { label: "Waktu fokus", nilai: `${rekap.fokusMenit} mnt`, icon: <IconTarget className="size-4" />, tone: "blue" },
    { label: "Sesi tuntas", nilai: `${rekap.sesiTuntas}/${rekap.sesiTotal}`, icon: <IconCheck className="size-4" />, tone: "green" },
    { label: "Jeda diambil", nilai: String(rekap.jedaDiambil), icon: <IconCoffee className="size-4" />, tone: "teal" },
    { label: "Tab ditinggal", nilai: `${rekap.kaliTinggalTab}×`, icon: <IconEye className="size-4" />, tone: "amber" },
  ];
  return (
    <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
      {item.map((x) => (
        <div key={x.label} className="flex flex-col gap-2 rounded-xl border border-line bg-white p-3.5">
          <IconChip tone={x.tone} size="sm">
            {x.icon}
          </IconChip>
          <div className="flex flex-col-reverse">
            <dt className="text-xs text-ink-2">{x.label}</dt>
            <dd className="text-xl font-extrabold tabular-nums text-ink">{x.nilai}</dd>
          </div>
        </div>
      ))}
    </dl>
  );
}
const STATUS: Record<StatusSesi, { label: string; kelas: string }> = {
  selesai: { label: "Tuntas", kelas: "bg-green-600 text-white" },
  dihentikan: { label: "Berhenti di tengah", kelas: "bg-amber-100 text-amber-900" },
  dilewati: { label: "Dilewati", kelas: "bg-slate-200 text-ink-2" },
  ditunda: { label: "Ditunda", kelas: "bg-slate-200 text-ink-2" },
  belum: { label: "Belum dimulai", kelas: "border-2 border-line bg-white text-ink-2" },
};

/** Ringkasan tiap sesi: rencana dibanding waktu fokus yang benar-benar berjalan. */
function SesiMalamIni({ sesi }: { sesi: SesiAktual[] }) {
  // Sesi yang ditunda karena jadwal disesuaikan tidak dihitung sebagai rencana malam ini.
  const rencana = sesi.filter((s) => s.status !== "ditunda").reduce((a, s) => a + (s.menitDisesuaikan ?? s.menitRencana), 0);
  const fokus = sesi.reduce((a, s) => a + s.menitFokus, 0);
  const ditunda = sesi.filter((s) => s.status === "ditunda").length;
  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-[15px] font-bold">Tiap sesi malam ini</h3>
        <p className="text-sm tabular-nums text-ink-2">
          Fokus {fokus} dari {rencana} menit yang direncanakan
          {ditunda > 0 && `, ${ditunda} sesi ditunda`}
        </p>
      </div>
      <ol className="mt-3 divide-y divide-line rounded-xl border border-line bg-white">
        {sesi.map((s) => {
          const target = s.menitDisesuaikan ?? s.menitRencana;
          const st = STATUS[s.status];
          return (
            <li key={s.no} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
              <span aria-hidden className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold ${st.kelas}`}>
                {s.status === "selesai" ? <IconCheck className="size-3.5" /> : s.no}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{s.tugas}</p>
                <p className="text-xs text-ink-2">
                  {st.label}
                  {s.mulaiAktual && `, mulai ${idTime(s.mulaiAktual)}`}
                  {s.rencanaMulai && s.mulaiAktual && s.mulaiAktual !== s.rencanaMulai && ` (rencana ${idTime(s.rencanaMulai)})`}
                  {s.menitDisesuaikan !== null && `, dipendekkan dari ${s.menitRencana} menit`}
                </p>
              </div>
              {s.status === "ditunda" ? (
                <p className="w-full text-right text-xs text-ink-2 sm:w-40">{target} mnt, dilanjutkan lain hari</p>
              ) : (
              <div className="w-full sm:w-40">
                <p className="text-right text-xs tabular-nums text-ink-2">
                  <b className="font-bold text-ink">{s.menitFokus}</b> / {target} mnt
                </p>
                <div
                  role="meter"
                  aria-valuemin={0}
                  aria-valuemax={target || 1}
                  aria-valuenow={Math.min(s.menitFokus, target)}
                  aria-label={`Fokus sesi ${s.no}: ${s.menitFokus} dari ${target} menit`}
                  className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200"
                >
                  <div
                    className={`h-full rounded-full ${s.status === "selesai" ? "bg-green-600" : "bg-amber-500"}`}
                    style={{ width: `${target ? Math.min(100, (s.menitFokus / target) * 100) : 0}%` }}
                  />
                </div>
              </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

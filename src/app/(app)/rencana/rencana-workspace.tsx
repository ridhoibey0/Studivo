"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState, useTransition } from "react";
import { Spinner } from "@/components/app/field";
import {
  IconAlert,
  IconCheck,
  IconList,
  IconMoon,
  IconShield,
  IconRencana,
  IconTarget,
  IconTimer,
} from "@/components/app/icons";
import { Alert, CardTitle, Pill, btn } from "@/components/ui";
import { BREAK_MIN, PERSIAPAN_TIDUR_MIN, type FatigueLevel } from "@/lib/fatigue";
import type { DrafRencana, Rencana } from "@/lib/plan/schema";
import { checkRencana } from "@/lib/plan/validate";
import { fromMin, idTime, onTimeline, roundUpTo, toMin } from "@/lib/time";
import { simpanAction, susunAction } from "./actions";
import { DeferredList, NightStrip, Timeline, type TimelineSesi } from "./plan-timeline";

const CONTOH_CERITA =
  "Kuis Statistika besok jam 8 pagi. Laporan praktikum Kimia dikumpulkan besok jam 23.59. Rangkuman Sejarah bab 4 untuk Senin depan.";
const MAKS_CERITA = 1000;

export type SavedPlan = {
  rencana: Rencana;
  sumber: "ai" | "cadangan";
  alasanCadangan: string | null;
  jamSekarang: string;
  jamBerhenti: string;
  modeCukup: boolean;
  ceritaTugas: string;
  diubah: boolean;
  dibuat: string; // "21.04"
  /** Penilaian umpan balik: true membantu, false tidak, null belum dinilai. */
  membantu: boolean | null;
};

type View = { kind: "form" } | { kind: "draf"; draf: DrafRencana } | { kind: "tersimpan"; plan: SavedPlan };

/** Asal jam berhenti bawaan: dari jam bangun di pengaturan, atau perkiraan bila jam bangun belum diatur. */
export type SaranJam = { jam: string; bangun: string | null; tidurMenit: number };

export function RencanaWorkspace({
  level,
  batasSesi,
  saran,
  jamSekarang,
  saved,
}: {
  level: FatigueLevel;
  batasSesi: number;
  saran: SaranJam;
  /** "HH:MM" saat halaman dimuat, di zona waktu pengguna. */
  jamSekarang: string;
  saved: SavedPlan | null;
}) {
  const defaultJamBerhenti = saran.jam;
  const [view, setView] = useState<View>(saved ? { kind: "tersimpan", plan: saved } : { kind: "form" });
  const [cerita, setCerita] = useState(saved?.ceritaTugas ?? "");
  const [jamBerhenti, setJamBerhenti] = useState(saved?.jamBerhenti ?? defaultJamBerhenti);
  const [modeCukup, setModeCukup] = useState(saved?.modeCukup ?? level === "tinggi");
  const [saranDitolak, setSaranDitolak] = useState(false);
  const [error, setError] = useState<{ msg: string; field?: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const ids = { cerita: useId(), jam: useId(), cukup: useId(), err: useId() };

  function susun() {
    setError(null);
    startTransition(async () => {
      const res = await susunAction({ cerita, jamBerhenti, modeCukup });
      if (res.ok) setView({ kind: "draf", draf: res.draf });
      else setError({ msg: res.error, field: res.field });
    });
  }

  if (view.kind === "tersimpan") {
    return (
      <SavedView
        plan={view.plan}
        onBaru={() => {
          setView({ kind: "form" });
        }}
      />
    );
  }

  if (view.kind === "draf") {
    return (
      <DraftEditor
        key={JSON.stringify(view.draf.rencana)}
        draf={view.draf}
        batasSesi={batasSesi}
        onUbahCerita={() => setView({ kind: "form" })}
        onTersimpan={(plan) => setView({ kind: "tersimpan", plan })}
      />
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        susun();
      }}
      className="grid gap-5 lg:grid-cols-[1.4fr_1fr]"
      aria-busy={pending}
    >
      <div className="card p-6 sm:p-7">
        <CardTitle
          icon={<IconList />}
          tone="blue"
          title={<label htmlFor={ids.cerita}>Tugas malam ini</label>}
          sub="Tulis tugasnya dan kapan harus selesai"
          right={
            <button type="button" onClick={() => setCerita(CONTOH_CERITA)} className={btn("ghost", "sm")}>
              Isi contoh
            </button>
          }
        />
        <textarea
          id={ids.cerita}
          value={cerita}
          onChange={(e) => setCerita(e.target.value.slice(0, MAKS_CERITA))}
          rows={7}
          placeholder="Misalnya: Kuis Statistika besok jam 8 pagi. Laporan Kimia dikumpulkan besok malam."
          aria-invalid={error?.field === "cerita" || undefined}
          aria-describedby={`${ids.cerita}-hint ${error ? ids.err : ""}`}
          className={`mt-5 w-full resize-y rounded-xl border bg-white px-4 py-3 text-base leading-relaxed outline-none transition-[border-color,box-shadow] placeholder:text-slate-400 focus:border-iris focus:ring-4 focus:ring-iris/15 ${
            error?.field === "cerita" ? "border-tinggi" : "border-line"
          }`}
        />
        <div id={`${ids.cerita}-hint`} className="mt-2 flex justify-between gap-4 text-[13px] text-ink-2">
          <span>Tulis tenggatnya juga, misalnya &ldquo;besok jam 8 pagi&rdquo; atau &ldquo;Senin depan&rdquo;.</span>
          <span className="shrink-0 tabular-nums">
            {cerita.length}/{MAKS_CERITA}
          </span>
        </div>
        <p className="mt-4 flex items-start gap-2 text-[13px] leading-relaxed text-ink-2">
          <IconShield className="mt-0.5 size-4 shrink-0 text-slate-400" />
          Yang dikirim ke AI hanya teks ini, jam, dan jenis rencanamu. Nama dan email tidak ikut.
        </p>
      </div>

      <div className="flex flex-col gap-5">
        <JamBerhentiCard
          id={ids.jam}
          value={jamBerhenti}
          onChange={setJamBerhenti}
          saran={saran}
          jamSekarang={jamSekarang}
          batasSesi={batasSesi}
          jeda={BREAK_MIN[level]}
        />

        <div className="card p-6">
          <CardTitle
            icon={<IconTarget />}
            tone="green"
            title={<label htmlFor={ids.cukup}>Cukup untuk malam ini</label>}
            sub="Hanya tugas dengan tenggat 24 jam ke depan"
            right={
              <button
                id={ids.cukup}
                type="button"
                role="switch"
                aria-checked={modeCukup}
                onClick={() => {
                  if (level === "tinggi" && modeCukup) setSaranDitolak(true);
                  setModeCukup((v) => !v);
                }}
                className="grid h-11 w-14 shrink-0 place-items-center rounded-full"
              >
                <span aria-hidden className={`relative h-7 w-12 rounded-full transition-colors ${modeCukup ? "bg-iris" : "bg-ink-2"}`}>
                  <span
                    className={`absolute left-0 top-1 size-5 rounded-full bg-white shadow transition-transform ${
                      modeCukup ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </span>
              </button>
            }
          />
          <p className="mt-3 text-[13px] leading-relaxed text-ink-2">Tugas lain masuk daftar ditunda.</p>
          {level === "tinggi" && (
            <Alert tone="amber" className="mt-3" role="status">
              {saranDitolak && !modeCukup
                ? "Kamu mematikan saran ini. Sesi tetap dibatasi 25 menit."
                : "Menyala karena rencana paling ringan disarankan. Kamu bisa mematikannya."}
            </Alert>
          )}
        </div>

        {error && (
          <div id={ids.err}>
            <Alert tone="red" role="alert" icon={<IconAlert className="size-4" />}>
              {error.msg}
            </Alert>
          </div>
        )}

        <button type="submit" disabled={pending} className={btn("primary", "lg", "w-full")}>
          {pending ? <Spinner /> : <IconRencana className="size-5" />}
          {pending ? "Menyusun rencana…" : "Susun rencana"}
        </button>
        {pending && (
          <p className="-mt-2 text-center text-[13px] text-ink-2" aria-live="polite">
            Biasanya beberapa detik, paling lama sekitar 10 detik.
          </p>
        )}
      </div>
    </form>
  );
}

/* ---------- Jam berhenti dan waktu yang tersedia ---------- */

const durasiTeks = (menit: number) => {
  const j = Math.floor(menit / 60);
  const m = menit % 60;
  return j && m ? `${j} jam ${m} menit` : j ? `${j} jam` : `${m} menit`;
};
const jamKoma = (menit: number) => `${String(menit / 60).replace(".", ",")} jam`;

/**
 * Pilihan jam berhenti tiap 15 menit sampai 03.00, mulai 19.00 atau 30 menit dari sekarang
 * (mana yang lebih malam). Ditulis "22.30" supaya sama dengan timeline.
 */
function pilihanJam(jamSekarang: string, nilai: string[]) {
  const pagi = 12 * 60; // jam sebelum 12.00 dianggap lewat tengah malam
  const now = onTimeline(jamSekarang, pagi);
  const out = new Set<string>();
  for (let m = Math.max(19 * 60, roundUpTo(now + 30, 15)); m <= 27 * 60; m += 15) out.add(fromMin(m));
  nilai.forEach((v) => out.add(v));
  return [...out].sort((a, b) => onTimeline(a, pagi) - onTimeline(b, pagi));
}

function JamBerhentiCard({
  id,
  value,
  onChange,
  saran,
  jamSekarang,
  batasSesi,
  jeda,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  saran: SaranJam;
  jamSekarang: string;
  batasSesi: number;
  jeda: number;
}) {
  const nowMin = toMin(jamSekarang);
  const tersedia = Math.max(0, onTimeline(value, nowMin) - nowMin);
  // Sesi + jeda berulang; jeda terakhir tidak perlu.
  const muat = tersedia >= batasSesi ? Math.floor((tersedia + jeda) / (batasSesi + jeda)) : 0;
  const lewatSaran = saran.bangun !== null && onTimeline(value, nowMin) > onTimeline(saran.jam, nowMin);
  const tidurJadi = saran.bangun ? (toMin(saran.bangun) - toMin(value) - PERSIAPAN_TIDUR_MIN + 1440 * 2) % 1440 : 0;

  return (
    <div className="card p-6">
      <CardTitle icon={<IconMoon />} tone="violet" title="Jam berhenti" sub="Semua sesi selesai sebelum jam ini" />
      <p className="mt-4 text-4xl font-extrabold tabular-nums tracking-tight">{idTime(value)}</p>
      <p className="mt-1 text-[13px] leading-relaxed text-ink-2">
        {saran.bangun ? (
          value === saran.jam ? (
            <>
              Supaya tidur {jamKoma(saran.tidurMenit)} sebelum bangun {idTime(saran.bangun)}, ditambah {PERSIAPAN_TIDUR_MIN} menit bersiap
              tidur.
            </>
          ) : (
            <>Saran dari jam bangunmu: {idTime(saran.jam)}.</>
          )
        ) : (
          <>Perkiraan. Atur jam bangunmu supaya jam berhenti dihitung dari waktu tidurmu.</>
        )}{" "}
        <Link href="/pengaturan#tidur" className="font-medium text-iris underline-offset-2 hover:underline">
          {saran.bangun ? "Ubah jam bangun" : "Atur jam bangun"}
        </Link>
      </p>

      <label htmlFor={id} className="mt-4 block text-sm font-semibold">
        Ganti untuk malam ini
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1.5 h-11 w-full rounded-xl border border-line bg-white px-3 text-base font-semibold tabular-nums outline-none focus:border-iris focus:ring-4 focus:ring-iris/15"
      >
        {pilihanJam(jamSekarang, [value, saran.jam]).map((j) => (
          <option key={j} value={j}>
            {idTime(j)}
            {j === saran.jam ? (saran.bangun ? " (saran)" : " (perkiraan)") : ""}
          </option>
        ))}
      </select>
      {lewatSaran && (
        <p className="mt-2 text-[13px] font-medium text-amber-800" role="status">
          Lewat dari saran. Tidurmu jadi sekitar {durasiTeks(tidurJadi)}.
        </p>
      )}

      <div className="mt-5 rounded-xl bg-mist p-4" aria-live="polite">
        <p className="text-sm text-ink-2">
          Waktu belajar dari {idTime(jamSekarang)} sampai {idTime(value)}
        </p>
        <p className="mt-0.5 text-2xl font-extrabold tabular-nums">{tersedia ? durasiTeks(tersedia) : "Habis"}</p>
        <div className="mt-2 flex gap-1" aria-hidden>
          {Array.from({ length: Math.min(muat, 8) }, (_, i) => (
            <span key={i} className="h-2 flex-1 rounded-full bg-iris" />
          ))}
          {muat === 0 && <span className="h-2 flex-1 rounded-full bg-line" />}
        </div>
        <p className="mt-2 text-[13px] leading-relaxed text-ink-2">
          {muat > 0
            ? `Muat sekitar ${muat} sesi ${batasSesi} menit dengan jeda ${jeda} menit. Tugas yang tidak muat masuk daftar ditunda.`
            : "Kurang dari satu sesi. Pilih jam berhenti yang lebih malam, atau istirahat malam ini."}
        </p>
      </div>
    </div>
  );
}

/* ---------- Draf yang bisa diedit ---------- */

type EditItem = { key: string; tugas: string; alasan: string; durasi: number; gap: number };
type Moved = { item: EditItem; index: number };

function DraftEditor({
  draf,
  batasSesi,
  onUbahCerita,
  onTersimpan,
}: {
  draf: DrafRencana;
  batasSesi: number;
  onUbahCerita: () => void;
  onTersimpan: (p: SavedPlan) => void;
}) {
  const router = useRouter();
  const nowMin = toMin(draf.jamSekarang);
  const stopMin = onTimeline(draf.jamBerhenti, nowMin);

  const initial = useMemo(() => {
    const sorted = draf.rencana.sesi
      .map((s, i) => ({ ...s, start: onTimeline(s.mulai, nowMin), i }))
      .sort((a, b) => a.start - b.start);
    return {
      first: sorted[0]?.start ?? nowMin,
      items: sorted.map((s, idx) => ({
        key: `s${s.i}`,
        tugas: s.tugas,
        alasan: s.alasan,
        durasi: s.durasi_menit,
        gap: idx === 0 ? 0 : s.start - (sorted[idx - 1].start + sorted[idx - 1].durasi_menit),
      })),
    };
  }, [draf, nowMin]);

  const [items, setItems] = useState<EditItem[]>(initial.items);
  const [moved, setMoved] = useState<Moved[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const diubah = moved.length > 0 || items.some((it, i) => it.durasi !== initial.items[i]?.durasi || it.key !== initial.items[i]?.key);

  // Hitung ulang jam mulai: sesi pertama tetap, sisanya mengikuti durasi + jeda aslinya.
  const timeline: TimelineSesi[] = [];
  let cursor = initial.first;
  items.forEach((it, i) => {
    const start = i === 0 ? cursor : cursor + Math.max(it.gap, 5);
    timeline.push({ key: it.key, tugas: it.tugas, alasan: it.alasan, start, durasi: it.durasi, lewat: start + it.durasi > stopMin });
    cursor = start + it.durasi;
  });

  const rencana: Rencana = {
    sesi: timeline.map((s) => ({ tugas: s.tugas, mulai: fromMin(s.start), durasi_menit: s.durasi, alasan: s.alasan })),
    ditunda: [
      ...draf.rencana.ditunda,
      ...moved.map((m) => ({ tugas: m.item.tugas, alasan: "Kamu memindahkannya dari rencana malam ini." })),
    ],
    pesan: draf.rencana.pesan,
  };
  const cek = checkRencana(rencana, { batasSesi, jamSekarang: draf.jamSekarang, jamBerhenti: draf.jamBerhenti });

  function simpan() {
    setError(null);
    startTransition(async () => {
      const res = await simpanAction({
        rencana,
        sumber: draf.sumber,
        alasanCadangan: draf.alasanCadangan,
        jamBerhenti: draf.jamBerhenti,
        jamSekarang: draf.jamSekarang,
        modeCukup: draf.modeCukup,
        ceritaTugas: draf.ceritaTugas,
        diubah,
      });
      if (!res.ok) return setError(res.error);
      const now = new Date();
      onTersimpan({
        rencana,
        sumber: draf.sumber,
        alasanCadangan: draf.alasanCadangan ?? null,
        jamSekarang: draf.jamSekarang,
        jamBerhenti: draf.jamBerhenti,
        modeCukup: draf.modeCukup,
        ceritaTugas: draf.ceritaTugas,
        diubah,
        dibuat: `${String(now.getHours()).padStart(2, "0")}.${String(now.getMinutes()).padStart(2, "0")}`,
        membantu: null,
      });
      router.refresh();
    });
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
      <section aria-labelledby="draf-judul" className="card p-5 sm:p-7">
        <SourceNote sumber={draf.sumber} alasan={draf.alasanCadangan} />
        <h2 id="draf-judul" className="mt-5 text-2xl font-extrabold leading-tight tracking-tight text-ink">
          Draf rencana malam ini
        </h2>
        <p className="mt-1 text-sm text-ink-2">Belum tersimpan.{draf.rencana.pesan ? ` ${draf.rencana.pesan}` : ""}</p>
        <div className="mt-5">
          <NightStrip nowMin={nowMin} stopMin={stopMin} sesi={timeline} />
        </div>
        <div className="mt-6">
          {timeline.length === 0 ? (
            <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-[15px] text-ink-2">
              Tidak ada sesi malam ini. Kembalikan sesi dari daftar ditunda, atau susun ulang dengan jam berhenti yang lebih
              malam.
            </p>
          ) : (
            <Timeline
              sesi={timeline}
              stopMin={stopMin}
              batas={batasSesi}
              onDurasi={(key, d) => setItems((xs) => xs.map((x) => (x.key === key ? { ...x, durasi: d } : x)))}
              onPindah={(key) => {
                const index = items.findIndex((x) => x.key === key);
                setMoved((m) => [...m, { item: items[index], index }]);
                setItems((xs) => xs.filter((x) => x.key !== key));
              }}
            />
          )}
        </div>
      </section>

      <aside className="flex flex-col gap-5">
        <div className="card p-5 sm:p-6">
          <CardTitle icon={<IconList />} tone="slate" title="Ditunda" sub="Tidak masuk jadwal malam ini" />
          <div className="mt-4">
            <DeferredList
              items={[
                ...draf.rencana.ditunda.map((d, i) => ({ key: `d${i}`, ...d })),
                ...moved.map((m) => ({
                  key: m.item.key,
                  tugas: m.item.tugas,
                  alasan: "Kamu memindahkannya dari rencana malam ini.",
                  bisaKembali: true,
                })),
              ]}
              onKembali={(key) => {
                const m = moved.find((x) => x.item.key === key);
                if (!m) return;
                setMoved((xs) => xs.filter((x) => x.item.key !== key));
                setItems((xs) => {
                  const copy = [...xs];
                  copy.splice(Math.min(m.index, copy.length), 0, m.item);
                  return copy;
                });
              }}
            />
          </div>
        </div>

        <div className="card p-5 sm:p-6">
          <p className="text-sm leading-relaxed text-ink-2">
            Ubah durasi atau tunda sesi dulu kalau perlu. Studivo mengecek ulang perubahanmu dengan aturan yang sama sebelum disimpan.
          </p>
          {!cek.ok && (
            <Alert tone="red" role="alert" className="mt-3" icon={<IconAlert className="size-4" />}>
              {cek.masalah[0]}
            </Alert>
          )}
          {error && (
            <Alert tone="red" role="alert" className="mt-3" icon={<IconAlert className="size-4" />}>
              {error}
            </Alert>
          )}
          <div className="mt-4 flex flex-col gap-2">
            <button type="button" onClick={simpan} disabled={pending || !cek.ok} className={btn("primary", "lg", "w-full")}>
              {pending && <Spinner />}
              {pending ? "Menyimpan…" : "Simpan rencana"}
            </button>
            <button type="button" onClick={onUbahCerita} disabled={pending} className={btn("secondary", "lg", "w-full")}>
              Ubah tugas dan susun ulang
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}

/* ---------- Rencana tersimpan ---------- */

function SavedView({ plan, onBaru }: { plan: SavedPlan; onBaru: () => void }) {
  const nowMin = toMin(plan.jamSekarang);
  const stopMin = onTimeline(plan.jamBerhenti, nowMin);
  const sesi: TimelineSesi[] = plan.rencana.sesi.map((s, i) => ({
    key: `s${i}`,
    tugas: s.tugas,
    alasan: s.alasan,
    start: onTimeline(s.mulai, nowMin),
    durasi: s.durasi_menit,
  }));
  return (
    <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
      <section aria-labelledby="simpan-judul" className="card p-5 sm:p-7">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-2.5 py-1 text-xs font-semibold text-green-700">
            <IconCheck className="size-3.5" />
            Tersimpan {plan.dibuat}
          </span>
          <span className="rounded-full bg-mist px-2.5 py-1 text-xs font-semibold text-ink-2">
            {plan.sumber === "ai" ? "Disusun AI" : "Rencana cadangan"}
            {plan.diubah ? " · kamu ubah" : ""}
          </span>
          {plan.modeCukup && (
            <span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-700">Mode cukup</span>
          )}
        </div>
        <h2 id="simpan-judul" className="mt-5 text-2xl font-extrabold leading-tight tracking-tight text-ink">
          Rencana malam ini
        </h2>
        {plan.rencana.pesan && <p className="mt-1 text-sm text-ink-2">{plan.rencana.pesan}</p>}
        <div className="mt-5">
          <NightStrip nowMin={nowMin} stopMin={stopMin} sesi={sesi} />
        </div>
        <div className="mt-6">
          {sesi.length ? (
            <Timeline sesi={sesi} stopMin={stopMin} />
          ) : (
            <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-[15px] text-ink-2">
              Rencana ini tidak punya sesi.
            </p>
          )}
        </div>
      </section>
      <aside className="flex flex-col gap-5">
        <div className="card p-5 sm:p-6">
          <CardTitle
            icon={<IconTimer />}
            tone="blue"
            title={plan.membantu === null ? "Jalankan dengan timer" : `Kamu menilai rencana ini ${plan.membantu ? "membantu" : "tidak membantu"}`}
            sub={
              plan.membantu === null
                ? "Timer mengikuti durasi dan jeda di rencana ini"
                : "Timer masih bisa dibuka kalau sesi belum selesai"
            }
          />
          <div className="mt-5 flex flex-col gap-2">
            {sesi.length > 0 && (
              <Pill href="/rencana/sesi" variant={plan.membantu === null ? "primary" : "secondary"} size="lg" className="w-full">
                {plan.membantu === null ? "Mulai sesi" : "Buka timer"}
              </Pill>
            )}
            <button type="button" onClick={onBaru} className={btn("secondary", "lg", "w-full")}>
              Susun rencana baru
            </button>
            <Pill href="/dashboard" variant="ghost" size="lg" className="w-full">
              Lihat dashboard
            </Pill>
          </div>
        </div>
        <div className="card p-5 sm:p-6">
          <CardTitle icon={<IconList />} tone="slate" title="Ditunda" sub="Tidak masuk jadwal malam ini" />
          <div className="mt-4">
            <DeferredList items={plan.rencana.ditunda.map((d, i) => ({ key: `d${i}`, ...d }))} />
          </div>
        </div>
      </aside>
    </div>
  );
}

function SourceNote({ sumber, alasan }: { sumber: "ai" | "cadangan"; alasan?: string }) {
  if (sumber === "ai") {
    return (
      <p className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
        <IconCheck className="size-3.5" />
        Disusun AI, sudah dicek dengan aturan lelahmu
      </p>
    );
  }
  return (
    <Alert tone="amber" title="Rencana cadangan." icon={<IconAlert className="size-4" />}>
      {alasan ? `${alasan} ` : ""}Studivo mengurutkan tugas dari tenggat terdekat, membaginya sesuai batas sesi, lalu
      memotongnya di jam berhenti.
    </Alert>
  );
}

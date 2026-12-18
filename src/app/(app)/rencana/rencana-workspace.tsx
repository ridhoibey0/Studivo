"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState, useTransition } from "react";
import { Spinner } from "@/components/app/field";
import {
  IconAlert,
  IconBawa,
  IconChat,
  IconCheck,
  IconFlag,
  IconList,
  IconMoon,
  IconPlus,
  IconShield,
  IconRencana,
  IconTarget,
  IconTimer,
  IconTrash,
} from "@/components/app/icons";
import { Alert, CardTitle, Pill, btn } from "@/components/ui";
import { BREAK_MIN, PERSIAPAN_TIDUR_MIN, type FatigueLevel } from "@/lib/fatigue";
import type { TugasTertunda } from "@/lib/plan/bawa";
import { labelRasio, terapkanKoreksi, type Koreksi } from "@/lib/plan/koreksi";
import { opsiSimulasi, simulasikan, type KonteksSimulasi, type Ringkasan } from "@/lib/plan/simulasi";
import type { DrafRencana, Rencana } from "@/lib/plan/schema";
import { dicentangAwal } from "@/lib/plan/tersimpan";
import {
  ESTIMASI_PILIHAN,
  MAKS_TUGAS,
  cocokTugas,
  dariCerita,
  labelTenggat,
  menitKeTenggat,
  pilihanTanggal,
  type TugasDaftar,
} from "@/lib/plan/tugas";
import { labelAlasan, type Penyesuaian } from "@/lib/plan/umpan";
import { checkRencana } from "@/lib/plan/validate";
import { fromMin, idTime, onTimeline, roundUpTo, toMin } from "@/lib/time";
import { bacaCeritaAction, simpanAction, susunAction } from "./actions";
import { PanelAI } from "./panel-ai";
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
  /** Alasan umpan balik malam sebelumnya yang dipakai menyesuaikan rencana ini. */
  dariUmpan: string | null;
};

type View =
  | { kind: "form" }
  | { kind: "daftar" }
  | { kind: "draf"; draf: DrafRencana }
  | { kind: "tersimpan"; plan: SavedPlan };

/** Siapa yang membaca cerita jadi daftar: AI, atau pembaca aturan beserta sebabnya. Null bila tanpa cerita. */
type Bacaan = { sumber: "ai" | "aturan"; catatan: string | null } | null;

/** Satu baris di langkah "Cek daftar tugas". */
type BarisTugas = TugasDaftar & { key: string; dariLalu: boolean };

/** Asal jam berhenti bawaan: dari jam bangun di pengaturan, atau perkiraan bila jam bangun belum diatur. */
export type SaranJam = { jam: string; bangun: string | null; tidurMenit: number };

let kunciBaris = 0;
const baris = (t: TugasDaftar, dariLalu: boolean): BarisTugas => ({ ...t, key: `t${++kunciBaris}`, dariLalu });

export function RencanaWorkspace({
  level,
  batasSesi,
  saran,
  jamSekarang,
  hariIni,
  saved,
  tertunda,
  malamLalu,
  adaptasi,
  koreksi,
}: {
  /** Saran koreksi perkiraan dari waktu fokus tugas yang sudah selesai. */
  koreksi: Koreksi | null;
  level: FatigueLevel;
  batasSesi: number;
  saran: SaranJam;
  /** "HH:MM" saat halaman dimuat, di zona waktu pengguna. */
  jamSekarang: string;
  /** "YYYY-MM-DD" di zona waktu pengguna. */
  hariIni: string;
  saved: SavedPlan | null;
  /** Tugas yang belum selesai dari malam sebelumnya. */
  tertunda: TugasTertunda[];
  /** "Jumat, 11 Des": malam asal tugas tertunda dan umpan balik. */
  malamLalu: string | null;
  /** Penyesuaian dari umpan balik "tidak membantu" malam sebelumnya. */
  adaptasi: Penyesuaian | null;
}) {
  const defaultJamBerhenti = saran.jam;
  const [view, setView] = useState<View>(saved ? { kind: "tersimpan", plan: saved } : { kind: "form" });
  const [cerita, setCerita] = useState(saved?.ceritaTugas ?? "");
  const [jamBerhenti, setJamBerhenti] = useState(saved?.jamBerhenti ?? defaultJamBerhenti);
  const [modeCukup, setModeCukup] = useState(saved?.modeCukup ?? (level === "tinggi" || !!adaptasi?.sarankanCukup));
  const [saranDitolak, setSaranDitolak] = useState(false);
  // Tugas tertunda yang tenggatnya belum lewat langsung dicentang; tugas dari Kalender hanya bila tenggatnya 3 hari lagi atau kurang.
  const [dibawa, setDibawa] = useState<Set<number>>(() => new Set(tertunda.flatMap((t, i) => (dicentangAwal(t, hariIni, jamSekarang) ? [i] : []))));
  const [pakaiAdaptasi, setPakaiAdaptasi] = useState(true);
  const [daftar, setDaftar] = useState<BarisTugas[]>([]);
  const [error, setError] = useState<{ msg: string; field?: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const [membaca, startMembaca] = useTransition();
  const [bacaan, setBacaan] = useState<Bacaan>(null);
  const ids ={ cerita: useId(), jam: useId(), cukup: useId(), err: useId(), adaptasi: useId() };

  /** Langkah 1 → 2: baca cerita jadi daftar, tambah tugas yang dibawa dari malam sebelumnya. */
  function lanjut() {
    setError(null);
    const bawa = tertunda.filter((_, i) => dibawa.has(i));
    if (cerita.trim().length < 10 && bawa.length === 0) {
      return setError({
        msg: tertunda.length
          ? "Tulis tugasmu minimal 10 karakter, atau centang tugas dari malam sebelumnya."
          : "Tulis tugasmu minimal 10 karakter.",
        field: "cerita",
      });
    }
    startMembaca(async () => {
      // AI membaca cerita; kalau gagal, server memakai pembaca aturan. Tanpa cerita tidak perlu ke server.
      let dariTeks: TugasDaftar[] = [];
      let info: Bacaan = null;
      if (cerita.trim()) {
        try {
          const res = await bacaCeritaAction({ cerita: cerita.trim() });
          if (!res.ok) return setError({ msg: res.error, field: "cerita" });
          dariTeks = res.tugas;
          info = { sumber: res.sumber, catatan: res.catatan };
        } catch {
          dariTeks = dariCerita(cerita, hariIni, jamSekarang);
          info = { sumber: "aturan", catatan: "Server tidak bisa dihubungi, jadi ceritamu dibaca dengan aturan sederhana. Cek lagi nama dan tenggatnya." };
        }
      }
      // Tugas yang ditulis lagi di cerita tidak perlu muncul dua kali.
      const sisaBawa = bawa.filter((b) => !dariTeks.some((t) => cocokTugas(t.judul, b.judul)));
      const hasil = [
        ...sisaBawa.map((b) => baris({ judul: b.judul, tenggat: b.tenggat, estimasiMenit: b.estimasiMenit, dahulukan: false }, true)),
        ...dariTeks.map((t) => baris(t, false)),
      ].slice(0, MAKS_TUGAS);
      if (!hasil.length) {
        return setError({ msg: "Studivo belum menemukan tugas di ceritamu. Tulis nama tugas dan kapan harus selesai.", field: "cerita" });
      }
      setBacaan(info);
      setDaftar(hasil);
      setView({ kind: "daftar" });
    });
  }

  function susun() {
    setError(null);
    startTransition(async () => {
      const res = await susunAction({
        cerita: cerita.trim(),
        jamBerhenti,
        modeCukup,
        tugas: daftar.map(({ judul, tenggat, estimasiMenit, dahulukan }) => ({ judul, tenggat, estimasiMenit, dahulukan })),
        pakaiAdaptasi: !!adaptasi && pakaiAdaptasi,
      });
      if (res.ok) setView({ kind: "draf", draf: res.draf });
      else setError({ msg: res.error, field: res.field });
    });
  }

  if (view.kind === "daftar") {
    return (
      <DaftarEditor
        daftar={daftar}
        setDaftar={setDaftar}
        hariIni={hariIni}
        jamSekarang={jamSekarang}
        jamBerhenti={jamBerhenti}
        modeCukup={modeCukup}
        malamLalu={malamLalu}
        sarankanDahulukan={!!adaptasi?.sarankanDahulukan && pakaiAdaptasi}
        bacaan={bacaan}
        koreksi={koreksi}
        saran={saran}
        simulasi={{
          hariIni,
          jamSekarang,
          level,
          // Sama dengan susunRencana di server: penyesuaian umpan balik hanya bisa memperpendek sesi.
          batasSesi: !!adaptasi && pakaiAdaptasi ? Math.min(batasSesi, adaptasi.targetSesi) : batasSesi,
          alasanBatas: !!adaptasi && pakaiAdaptasi ? (adaptasi.alasanBatas ?? undefined) : undefined,
          sesiPenuh: !!adaptasi && pakaiAdaptasi ? adaptasi.sesiPenuh : undefined,
        }}
        onPakai={(jam, cukup) => {
          setJamBerhenti(jam);
          setModeCukup(cukup);
        }}
        pending={pending}
        error={error}
        onKembali={() => {
          setError(null);
          setView({ kind: "form" });
        }}
        onSusun={susun}
      />
    );
  }

  if (view.kind === "tersimpan") {
    return (
      <SavedView
        plan={view.plan}
        batasSesi={batasSesi}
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
        onUbahCerita={() => setView(daftar.length ? { kind: "daftar" } : { kind: "form" })}
        onTersimpan={(plan) => setView({ kind: "tersimpan", plan })}
      />
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        lanjut();
      }}
      className="grid gap-5 lg:grid-cols-[1.4fr_1fr]"
    >
      <div className="flex flex-col gap-5">
      {tertunda.length > 0 && (
        <TertundaCard tertunda={tertunda} malamLalu={malamLalu} hariIni={hariIni} dibawa={dibawa} setDibawa={setDibawa} />
      )}
      <div className="card p-6 sm:p-7">
        <CardTitle
          icon={<IconList />}
          tone="blue"
          title={<label htmlFor={ids.cerita}>{tertunda.length ? "Tugas baru malam ini" : "Tugas malam ini"}</label>}
          sub={
            tertunda.length
              ? "Boleh dikosongkan kalau hanya mengerjakan tugas di atas"
              : "Tulis tugasnya dan kapan harus selesai"
          }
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
          Cerita ini dikirim ke AI untuk dibaca jadi daftar tugas. Setelah itu AI hanya menerima daftar tugas, jam, dan jenis
          rencanamu. Nama, email, dan angka check-in tidak ikut.
        </p>
      </div>
      </div>

      <div className="flex flex-col gap-5">
        {adaptasi && (
          <div className="card border-violet-200 p-6">
            <CardTitle
              icon={<IconChat />}
              tone="violet"
              title={<label htmlFor={ids.adaptasi}>Dari umpan balikmu</label>}
              sub={malamLalu ? `Rencana ${malamLalu} dinilai tidak membantu` : "Rencana sebelumnya dinilai tidak membantu"}
              right={<Saklar id={ids.adaptasi} nyala={pakaiAdaptasi} onUbah={() => setPakaiAdaptasi((v) => !v)} />}
            />
            <p className="mt-3 text-[14px] leading-relaxed text-ink" aria-live="polite">
              {pakaiAdaptasi ? adaptasi.pesan : "Penyesuaian dimatikan. Rencana malam ini memakai aturan biasa."}
            </p>
          </div>
        )}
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
            title={<label htmlFor={ids.cukup}>Mode cukup</label>}
            sub="Hanya tugas dengan tenggat 24 jam ke depan"
            right={
              <Saklar
                id={ids.cukup}
                nyala={modeCukup}
                onUbah={() => {
                  if ((level === "tinggi" || adaptasi?.sarankanCukup) && modeCukup) setSaranDitolak(true);
                  setModeCukup((v) => !v);
                }}
              />
            }
          />
          <p className="mt-3 text-[13px] leading-relaxed text-ink-2">Tugas lain masuk daftar ditunda.</p>
          {(level === "tinggi" || adaptasi?.sarankanCukup) && (
            <Alert tone="amber" className="mt-3" role="status">
              {saranDitolak && !modeCukup
                ? "Kamu mematikan saran ini."
                : level === "tinggi"
                  ? "Menyala karena rencana paling ringan disarankan. Kamu tetap bisa mematikannya."
                  : "Menyala karena kemarin tugasnya terasa terlalu banyak. Kamu tetap bisa mematikannya."}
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

        <button type="submit" disabled={membaca} className={btn("primary", "lg", "w-full")}>
          {membaca ? <Spinner /> : <IconList className="size-5" />}
          {membaca ? "AI sedang membaca ceritamu…" : "Lanjut: cek daftar tugas"}
        </button>
        <p className="-mt-2 text-center text-[13px] text-ink-2" aria-live="polite">
          {membaca ? "Biasanya beberapa detik." : "AI mengubah ceritamu jadi daftar tugas. Kamu bisa memperbaikinya sebelum jadwal disusun."}
        </p>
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
              Dihitung supaya kamu bisa tidur {jamKoma(saran.tidurMenit)} sebelum bangun pukul {idTime(saran.bangun)}, plus{" "}
              {PERSIAPAN_TIDUR_MIN} menit bersiap tidur.
            </>
          ) : (
            <>Saran dari jam bangunmu: {idTime(saran.jam)}.</>
          )
        ) : (
          <>Ini masih perkiraan. Atur jam bangunmu supaya jam berhenti dihitung dari waktu tidurmu.</>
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
          Lebih malam dari saran. Waktu tidurmu jadi sekitar {durasiTeks(tidurJadi)}.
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
            : "Waktunya kurang dari satu sesi. Pilih jam berhenti yang lebih malam, atau istirahat saja malam ini."}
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
      ...moved.map((m) => ({ tugas: m.item.tugas, alasan: "Kamu menundanya dari rencana malam ini." })),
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
        tugas: draf.tugas.length ? draf.tugas : undefined,
        dariUmpan: (draf.dariUmpan as Parameters<typeof simpanAction>[0]["dariUmpan"]) ?? null,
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
        dariUmpan: draf.dariUmpan,
      });
      router.refresh();
    });
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
      <section aria-labelledby="draf-judul" className="card p-5 sm:p-7">
        <h2 id="draf-judul" className="text-2xl font-extrabold leading-tight tracking-tight text-ink">
          Draf rencana malam ini
        </h2>
        <p className="mt-1 text-sm text-ink-2">Belum tersimpan.</p>
        <div className="mt-4">
          <PanelAI
            sumber={draf.sumber}
            alasanCadangan={draf.alasanCadangan}
            jumlahTugas={draf.tugas.length || timeline.length}
            pesan={draf.rencana.pesan}
            dariUmpan={draf.dariUmpan ? labelAlasan(draf.dariUmpan)?.toLowerCase() : null}
            sesi={timeline}
            batasSesi={batasSesi}
            stopMin={stopMin}
            jamBerhenti={draf.jamBerhenti}
            jumlahDitunda={draf.rencana.ditunda.length + moved.length}
          />
        </div>
        <div className="mt-5">
          <NightStrip nowMin={nowMin} stopMin={stopMin} sesi={timeline} />
        </div>
        <div className="mt-6">
          {timeline.length === 0 ? (
            <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-[15px] text-ink-2">
              Belum ada sesi malam ini. Kembalikan sesi dari daftar ditunda, atau ubah daftar tugas lalu susun ulang dengan jam
              berhenti yang lebih malam.
            </p>
          ) : (
            <Timeline
              sesi={timeline}
              stopMin={stopMin}
              batas={batasSesi}
              dariAI={draf.sumber === "ai"}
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
                  alasan: "Kamu menundanya dari rencana malam ini.",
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
              {pending ? "Menyimpan rencana…" : "Simpan rencana"}
            </button>
            <button type="button" onClick={onUbahCerita} disabled={pending} className={btn("secondary", "lg", "w-full")}>
              Ubah daftar tugas
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}

/* ---------- Rencana tersimpan ---------- */

function SavedView({ plan, batasSesi, onBaru }: { plan: SavedPlan; batasSesi: number; onBaru: () => void }) {
  const nowMin = toMin(plan.jamSekarang);
  const stopMin = onTimeline(plan.jamBerhenti, nowMin);
  const sesi: TimelineSesi[] = plan.rencana.sesi.map((s, i) => ({
    key: `s${i}`,
    tugas: s.tugas,
    alasan: s.alasan,
    start: onTimeline(s.mulai, nowMin),
    durasi: s.durasi_menit,
  }));
  // Jumlah tugas: nama unik dari sesi dan daftar ditunda, tanpa akhiran dalam kurung seperti "(lanjutan)" atau "(sisa)".
  const jumlahTugas = new Set(
    [...plan.rencana.sesi, ...plan.rencana.ditunda].map((s) => s.tugas.replace(/(\s*\([^)]*\))+\s*$/, "").trim().toLowerCase()),
  ).size;
  return (
    <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
      <section aria-labelledby="simpan-judul" className="card p-5 sm:p-7">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-2.5 py-1 text-xs font-semibold text-green-700">
            <IconCheck className="size-3.5" />
            Tersimpan {plan.dibuat}
          </span>
          {plan.diubah && (
            <span className="rounded-full bg-mist px-2.5 py-1 text-xs font-semibold text-ink-2">Sudah kamu ubah</span>
          )}
          {plan.modeCukup && (
            <span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-700">Mode cukup</span>
          )}
        </div>
        <h2 id="simpan-judul" className="mt-5 text-2xl font-extrabold leading-tight tracking-tight text-ink">
          Rencana malam ini
        </h2>
        <div className="mt-4">
          <PanelAI
            sumber={plan.sumber}
            alasanCadangan={plan.alasanCadangan}
            jumlahTugas={jumlahTugas}
            pesan={plan.rencana.pesan}
            dariUmpan={plan.dariUmpan ? labelAlasan(plan.dariUmpan)?.toLowerCase() : null}
            sesi={sesi}
            batasSesi={batasSesi}
            stopMin={stopMin}
            jamBerhenti={plan.jamBerhenti}
            jumlahDitunda={plan.rencana.ditunda.length}
          />
        </div>
        <div className="mt-5">
          <NightStrip nowMin={nowMin} stopMin={stopMin} sesi={sesi} />
        </div>
        <div className="mt-6">
          {sesi.length ? (
            <Timeline sesi={sesi} stopMin={stopMin} dariAI={plan.sumber === "ai"} />
          ) : (
            <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-[15px] text-ink-2">
              Tidak ada sesi di rencana ini. Lihat daftar ditunda di samping.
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
                : "Timer masih bisa dibuka kalau ada sesi yang belum selesai"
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

/* ---------- Saklar ---------- */

function Saklar({ id, nyala, onUbah }: { id: string; nyala: boolean; onUbah: () => void }) {
  return (
    <button id={id} type="button" role="switch" aria-checked={nyala} onClick={onUbah} className="grid h-11 w-14 shrink-0 place-items-center rounded-full">
      <span aria-hidden className={`relative h-7 w-12 rounded-full transition-colors ${nyala ? "bg-iris" : "bg-ink-2"}`}>
        <span
          className={`absolute left-0 top-1 size-5 rounded-full bg-white shadow transition-transform ${nyala ? "translate-x-6" : "translate-x-1"}`}
        />
      </span>
    </button>
  );
}

const lamaTeks = (menit: number) => {
  const j = Math.floor(menit / 60);
  const m = menit % 60;
  return j && m ? `${j} jam ${m} menit` : j ? `${j} jam` : `${m} menit`;
};

/* ---------- Tugas yang belum selesai dari malam sebelumnya ---------- */

function TertundaCard({
  tertunda,
  malamLalu,
  hariIni,
  dibawa,
  setDibawa,
}: {
  tertunda: TugasTertunda[];
  malamLalu: string | null;
  hariIni: string;
  dibawa: Set<number>;
  setDibawa: (s: Set<number>) => void;
}) {
  const judulId = useId();
  const n = dibawa.size;
  return (
    <section aria-labelledby={judulId} className="card border-amber-200 p-6 sm:p-7">
      <CardTitle
        id={judulId}
        icon={<IconBawa />}
        tone="amber"
        title={tertunda.some((t) => t.sumber !== "daftar") ? `Belum selesai dari ${malamLalu ?? "malam sebelumnya"}` : "Tugas dari Kalender"}
        sub="Yang dicentang ikut masuk daftar tugas malam ini"
      />
      <ul className="mt-4 divide-y divide-line rounded-xl border border-line bg-white">
        {tertunda.map((t, i) => {
          const aktif = dibawa.has(i);
          const tenggat = t.tenggat ? `tenggat ${labelTenggat(t, hariIni)}` : "tanpa tenggat";
          return (
            <li key={`${t.judul}-${i}`}>
              <label className="flex min-h-14 cursor-pointer items-start gap-3 px-4 py-3 has-[:focus-visible]:bg-sky">
                <input
                  type="checkbox"
                  checked={aktif}
                  onChange={() => {
                    const s = new Set(dibawa);
                    if (aktif) s.delete(i);
                    else s.add(i);
                    setDibawa(s);
                  }}
                  className="mt-0.5 size-5 shrink-0 accent-[var(--color-iris)]"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold text-ink">{t.judul}</span>
                  <span className="mt-0.5 block text-[13px] text-ink-2">
                    {t.sumber === "belum tuntas" ? "Sesinya belum tuntas" : t.sumber === "daftar" ? "Dari Kalender" : "Ditunda"}, sisa sekitar {lamaTeks(t.estimasiMenit)},{" "}
                    {t.lewat ? <b className="font-semibold text-amber-800">{tenggat}, sudah lewat</b> : tenggat}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-[13px] text-ink-2" aria-live="polite">
        {n === 0 ? "Tidak ada yang dibawa. Tugas ini tetap ada di Kalender." : `${n} tugas ikut masuk daftar malam ini.`}
      </p>
    </section>
  );
}

/* ---------- Langkah cek daftar tugas ---------- */

const ESTIMASI_LABEL = (m: number) => lamaTeks(m);
const fieldKelas =
  "h-11 w-full rounded-lg border border-line bg-white px-3 text-[15px] outline-none transition-[border-color,box-shadow] focus:border-iris focus:ring-4 focus:ring-iris/15";

/* ---------- Kapasitas dan simulasi ---------- */

function ringkasTeks(r: Ringkasan) {
  if (r.total === 0) return "Belum ada tugas.";
  if (r.menitBelajar === 0) return "Tidak ada sesi yang muat.";
  return `${r.muat} dari ${r.total} tugas muat, ${lamaTeks(r.menitBelajar)} belajar`;
}

/**
 * Hasil penjadwal untuk daftar ini, dihitung di perangkat dengan aturan yang sama dengan server,
 * plus tiga pilihan pembanding. "Pakai" mengganti jam berhenti atau mode cukup untuk malam ini.
 */
function SimulasiCard({
  daftar,
  k,
  jamBerhenti,
  modeCukup,
  saran,
  onPakai,
  disabled,
}: {
  daftar: TugasDaftar[];
  k: KonteksSimulasi;
  jamBerhenti: string;
  modeCukup: boolean;
  saran: SaranJam;
  onPakai: (jamBerhenti: string, modeCukup: boolean) => void;
  disabled: boolean;
}) {
  const judulId = useId();
  const sekarang = useMemo(() => simulasikan(k, daftar, jamBerhenti, modeCukup), [k, daftar, jamBerhenti, modeCukup]);
  const opsi = useMemo(() => opsiSimulasi(k, daftar, jamBerhenti, modeCukup), [k, daftar, jamBerhenti, modeCukup]);
  const nowMin = toMin(k.jamSekarang);
  const lewatSaran = (jam: string) => saran.bangun !== null && onTimeline(jam, nowMin) > onTimeline(saran.jam, nowMin);
  const persen = sekarang.total ? Math.round((sekarang.muat / sekarang.total) * 100) : 0;

  return (
    <section aria-labelledby={judulId} className="card p-5 sm:p-6">
      <CardTitle
        id={judulId}
        icon={<IconMoon />}
        tone="violet"
        title="Muat malam ini?"
        sub={`Sampai ${idTime(jamBerhenti)}${modeCukup ? ", mode cukup" : ""}`}
      />
      <div className="mt-4 rounded-xl bg-mist p-4" aria-live="polite">
        <p className="text-lg font-extrabold leading-snug text-ink">{ringkasTeks(sekarang)}</p>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-white" aria-hidden>
          <div className="h-full rounded-full bg-iris transition-[width] duration-300" style={{ width: `${persen}%` }} />
        </div>
        <p className="mt-2 text-[13px] leading-relaxed text-ink-2">
          {sekarang.selesai ? `Sesi terakhir selesai ${idTime(sekarang.selesai)}, termasuk jeda.` : "Pilih jam berhenti yang lebih malam, atau istirahat malam ini."}
        </p>
        {sekarang.tidakMuat.length > 0 && (
          <ul className="mt-2 space-y-1 text-[13px] text-ink">
            {sekarang.tidakMuat.map((t) => (
              <li key={t.judul} className="flex gap-1.5">
                <IconFlag className="mt-0.5 size-3.5 shrink-0 text-amber-700" />
                <span className="min-w-0 break-words">
                  {t.judul}: {t.terjadwal ? `${lamaTeks(t.terjadwal)} dari ${lamaTeks(t.butuh)}` : "ditunda"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {daftar.length > 0 && opsi.length > 0 && (
        <>
          <h4 className="mt-5 text-sm font-bold text-ink">Bagaimana kalau</h4>
          <ul className="mt-2 divide-y divide-line rounded-xl border border-line">
            {opsi.map((o) => {
              const beda = o.hasil.muat - sekarang.muat;
              return (
                <li key={o.id} className="flex items-center gap-3 px-3.5 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-ink">
                      {o.label}
                      {o.id !== "cukup" && <span className="font-normal tabular-nums text-ink-2"> ({idTime(o.jamBerhenti)})</span>}
                    </p>
                    <p className="mt-0.5 text-[13px] text-ink-2">
                      {ringkasTeks(o.hasil)}
                      {beda !== 0 && <span className={beda > 0 ? "font-semibold text-green-700" : "font-semibold text-amber-800"}>{` (${beda > 0 ? "+" : ""}${beda})`}</span>}
                    </p>
                    {o.tidur !== 0 && (
                      <p className={`mt-0.5 text-[12px] ${o.tidur < 0 && lewatSaran(o.jamBerhenti) ? "font-semibold text-amber-800" : "text-ink-2"}`}>
                        {o.tidur > 0 ? `Waktu tidur 30 menit lebih lama` : `Waktu tidur 30 menit lebih sedikit${lewatSaran(o.jamBerhenti) ? ", lebih malam dari saran" : ""}`}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onPakai(o.jamBerhenti, o.modeCukup)}
                    aria-label={`Pakai pilihan: ${o.label}`}
                    className={btn("secondary", "sm", "shrink-0")}
                  >
                    Pakai
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-[12px] leading-relaxed text-ink-2">
            Dihitung dengan aturan yang sama seperti saat jadwal disusun, tanpa AI.
          </p>
        </>
      )}
    </section>
  );
}

function DaftarEditor({
  daftar,
  setDaftar,
  hariIni,
  jamSekarang,
  jamBerhenti,
  modeCukup,
  malamLalu,
  sarankanDahulukan,
  bacaan,
  koreksi,
  saran,
  simulasi,
  onPakai,
  pending,
  error,
  onKembali,
  onSusun,
}: {
  daftar: BarisTugas[];
  setDaftar: (f: (xs: BarisTugas[]) => BarisTugas[]) => void;
  hariIni: string;
  jamSekarang: string;
  jamBerhenti: string;
  modeCukup: boolean;
  malamLalu: string | null;
  sarankanDahulukan: boolean;
  bacaan: Bacaan;
  koreksi: Koreksi | null;
  saran: SaranJam;
  simulasi: KonteksSimulasi;
  onPakai: (jamBerhenti: string, modeCukup: boolean) => void;
  pending: boolean;
  error: { msg: string; field?: string } | null;
  onKembali: () => void;
  onSusun: () => void;
}) {
  const judulId = useId();
  const tanggal = pilihanTanggal(hariIni);
  const nowMin = toMin(jamSekarang);
  const kosong = daftar.some((t) => t.judul.trim().length < 2);
  // Perkiraan sebelum koreksi, supaya bisa dikembalikan.
  const [sebelumKoreksi, setSebelumKoreksi] = useState<Map<string, number> | null>(null);
  const ubah = (key: string, isi: Partial<TugasDaftar>) => setDaftar((xs) => xs.map((x) => (x.key === key ? { ...x, ...isi } : x)));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSusun();
      }}
      aria-busy={pending}
      className="grid gap-5 lg:grid-cols-[1.6fr_1fr]"
    >
      <section aria-labelledby={judulId} className="card p-5 sm:p-7">
        <CardTitle
          id={judulId}
          icon={<IconList />}
          tone="blue"
          title="Cek daftar tugas"
          sub={
            bacaan?.sumber === "ai"
              ? `Sudah ketemu ${daftar.length} tugas. Cek dulu sebelum jadwal disusun.`
              : `Ada ${daftar.length} tugas di daftar. Cek dulu sebelum jadwal disusun.`
          }
        />
        {bacaan?.sumber === "aturan" && bacaan.catatan && (
          <Alert tone="amber" className="mt-4" role="status">
            {bacaan.catatan}
          </Alert>
        )}
        {koreksi && (
          <div className="mt-4 rounded-xl border border-violet-200 bg-violet-50/60 p-4" aria-live="polite">
            <p className="text-sm font-semibold text-ink">
              {koreksi.rasio > 1 ? "Tugasmu biasanya butuh waktu lebih lama dari perkiraan" : "Tugasmu biasanya selesai lebih cepat dari perkiraan"}
            </p>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-2">
              Dari {koreksi.jumlah} tugas yang selesai dalam 30 hari terakhir, waktu fokusmu di timer {lamaTeks(koreksi.aktual)}, sedangkan
              perkiraannya {lamaTeks(koreksi.perkiraan)}. Itu sekitar {labelRasio(koreksi.rasio)} perkiraanmu.
            </p>
            {sebelumKoreksi ? (
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <p className="flex items-center gap-1.5 text-[13px] font-semibold text-green-700">
                  <IconCheck className="size-4" />
                  Perkiraan tugas baru sudah dikali {labelRasio(koreksi.rasio)}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setDaftar((xs) => xs.map((x) => (sebelumKoreksi.has(x.key) ? { ...x, estimasiMenit: sebelumKoreksi.get(x.key)! } : x)));
                    setSebelumKoreksi(null);
                  }}
                  className={btn("ghost", "sm")}
                >
                  Kembalikan perkiraan
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  // Tugas dari malam sebelumnya sudah berisi sisa waktu, jadi tidak ikut dikoreksi.
                  const baru = daftar.filter((x) => !x.dariLalu);
                  setSebelumKoreksi(new Map(baru.map((x) => [x.key, x.estimasiMenit])));
                  const hasil = new Map(terapkanKoreksi(baru, koreksi.rasio).map((x) => [x.key, x.estimasiMenit]));
                  setDaftar((xs) => xs.map((x) => (hasil.has(x.key) ? { ...x, estimasiMenit: hasil.get(x.key)! } : x)));
                }}
                disabled={!daftar.some((x) => !x.dariLalu)}
                className={btn("secondary", "sm", "mt-3")}
              >
                Sesuaikan perkiraan ({labelRasio(koreksi.rasio)})
              </button>
            )}
          </div>
        )}
        {sarankanDahulukan && (
          <Alert tone="amber" className="mt-4" icon={<IconFlag className="size-4" />}>
            Kemarin urutannya kurang pas. Tandai tugas yang mau dikerjakan dulu dengan tombol Dahulukan.
          </Alert>
        )}

        <ol className="mt-5 flex flex-col gap-3">
          {daftar.map((t, i) => {
            const sisa = menitKeTenggat(t, hariIni, nowMin);
            const lewat = sisa !== null && sisa < 0;
            const luar24 = modeCukup && (sisa === null || sisa > 24 * 60);
            const base = `tugas-${t.key}`;
            return (
              <li
                key={t.key}
                className={`rounded-xl border p-4 transition-colors ${t.dahulukan ? "border-iris bg-sky/60" : "border-line bg-white"}`}
              >
                <div className="flex items-start gap-3">
                  <span aria-hidden className="mt-2.5 w-5 shrink-0 text-right text-sm font-bold tabular-nums text-ink-2">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <label htmlFor={`${base}-judul`} className="sr-only">
                      Nama tugas {i + 1}
                    </label>
                    <input
                      id={`${base}-judul`}
                      value={t.judul}
                      maxLength={80}
                      onChange={(e) => ubah(t.key, { judul: e.target.value })}
                      aria-invalid={t.judul.trim().length < 2 || undefined}
                      className={`${fieldKelas} font-semibold`}
                    />
                    <div className="mt-3 grid gap-3 sm:grid-cols-[1.3fr_0.8fr_1fr]">
                      <div>
                        <label htmlFor={`${base}-tgl`} className="text-xs font-semibold text-ink-2">
                          Tenggat
                        </label>
                        <select
                          id={`${base}-tgl`}
                          value={t.tenggat?.tanggal ?? ""}
                          onChange={(e) =>
                            ubah(t.key, {
                              tenggat: e.target.value ? { tanggal: e.target.value, jam: t.tenggat?.jam ?? "23:59" } : null,
                            })
                          }
                          className={`${fieldKelas} mt-1`}
                        >
                          <option value="">Tidak ada tenggat</option>
                          {t.tenggat && !tanggal.some((x) => x.nilai === t.tenggat?.tanggal) && (
                            <option value={t.tenggat.tanggal}>{labelTenggat(t, hariIni).replace(/ \d.*$/, "")}</option>
                          )}
                          {tanggal.map((x) => (
                            <option key={x.nilai} value={x.nilai}>
                              {x.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor={`${base}-jam`} className="text-xs font-semibold text-ink-2">
                          Jam
                        </label>
                        <input
                          id={`${base}-jam`}
                          type="time"
                          step={300}
                          disabled={!t.tenggat}
                          value={t.tenggat?.jam ?? ""}
                          onChange={(e) => t.tenggat && e.target.value && ubah(t.key, { tenggat: { ...t.tenggat, jam: e.target.value } })}
                          className={`${fieldKelas} mt-1 tabular-nums disabled:bg-mist disabled:text-ink-2`}
                        />
                      </div>
                      <div>
                        <label htmlFor={`${base}-lama`} className="text-xs font-semibold text-ink-2">
                          Perkiraan
                        </label>
                        <select
                          id={`${base}-lama`}
                          value={t.estimasiMenit}
                          onChange={(e) => ubah(t.key, { estimasiMenit: Number(e.target.value) })}
                          className={`${fieldKelas} mt-1`}
                        >
                          {[...new Set([...ESTIMASI_PILIHAN, t.estimasiMenit])]
                            .sort((a, b) => a - b)
                            .map((m) => (
                              <option key={m} value={m}>
                                {ESTIMASI_LABEL(m)}
                              </option>
                            ))}
                        </select>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        aria-pressed={t.dahulukan}
                        onClick={() => ubah(t.key, { dahulukan: !t.dahulukan })}
                        className={`inline-flex h-11 items-center gap-1.5 rounded-lg px-3.5 text-sm font-semibold transition-colors ${
                          t.dahulukan ? "bg-iris text-white hover:bg-iris-2" : "border border-line bg-white text-ink hover:bg-mist"
                        }`}
                      >
                        <IconFlag className="size-4" />
                        {t.dahulukan ? "Didahulukan" : "Dahulukan"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDaftar((xs) => xs.filter((x) => x.key !== t.key))}
                        aria-label={`Hapus ${t.judul || `tugas ${i + 1}`}`}
                        className="inline-flex h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-ink-2 transition-colors hover:bg-red-50 hover:text-red-700"
                      >
                        <IconTrash className="size-4" />
                        Hapus
                      </button>
                      {t.dariLalu && (
                        <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
                          Dari {malamLalu ?? "malam sebelumnya"}
                        </span>
                      )}
                      {lewat && <span className="text-xs font-semibold text-amber-800">Tenggat sudah lewat</span>}
                      {!lewat && luar24 && <span className="text-xs text-ink-2">Lebih dari 24 jam lagi, mode cukup akan menundanya</span>}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>

        {daftar.length === 0 && (
          <p className="mt-5 rounded-xl border border-dashed border-line px-4 py-8 text-center text-[15px] text-ink-2">
            Belum ada tugas di daftar. Tambahkan tugas, atau kembali ke ceritamu.
          </p>
        )}
        {daftar.length < MAKS_TUGAS && (
          <button
            type="button"
            onClick={() =>
              setDaftar((xs) => [...xs, baris({ judul: "", tenggat: null, estimasiMenit: 60, dahulukan: false }, false)])
            }
            className={btn("secondary", "md", "mt-4")}
          >
            <IconPlus className="size-4" />
            Tambah tugas
          </button>
        )}
      </section>

      <aside className="flex flex-col gap-5">
        <SimulasiCard
          daftar={daftar.filter((t) => t.judul.trim().length >= 2)}
          k={simulasi}
          jamBerhenti={jamBerhenti}
          modeCukup={modeCukup}
          saran={saran}
          onPakai={onPakai}
          disabled={pending}
        />

        <div className="card p-5 sm:p-6">
          {/* Penanda AI yang sama dengan panel di draf dan butir di halaman depan. */}
          <div className="flex items-start gap-3.5">
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-sky">
              <Image src="/stiker/ikon-daftar.webp" alt="" width={107} height={135} className="h-8 w-auto" />
            </span>
            <div>
              <h3 className="font-bold text-ink">Jadwal dari Studivo, alasan dari AI</h3>
              <p className="mt-0.5 text-sm leading-relaxed text-ink-2">
                Studivo menghitung jadwal {daftar.length} tugas ini dengan aturan tetap, lalu AI menulis alasan tiap sesi. Kalau AI gagal, jadwalnya tetap sama.
              </p>
            </div>
          </div>
          {pending && (
            // Jadwal dihitung dalam hitungan milidetik, jadi yang ditunggu pengguna adalah langkah AI.
            <ol className="mt-4 space-y-2 rounded-xl bg-sky/60 p-3.5 text-sm" aria-label="Tahap menyusun rencana">
              <li className="flex items-center gap-2.5 text-ink-2">
                <IconCheck className="size-4 shrink-0 text-green-600" />
                Studivo menghitung jadwal sampai jam berhenti
              </li>
              <li className="flex items-center gap-2.5 font-semibold text-ink">
                <Spinner />
                AI menulis alasan tiap sesi
              </li>
            </ol>
          )}
          {error && (
            <Alert tone="red" role="alert" className="mt-4" icon={<IconAlert className="size-4" />}>
              {error.msg}
            </Alert>
          )}
          <button type="submit" disabled={pending || daftar.length === 0 || kosong} className={btn("primary", "lg", "mt-4 w-full")}>
            {pending ? <Spinner /> : <IconRencana className="size-5" />}
            {pending ? "Menyusun rencana…" : "Susun rencana"}
          </button>
          <p className="mt-2 text-center text-[13px] text-ink-2" aria-live="polite">
            {pending ? "Biasanya beberapa detik." : kosong ? "Ada tugas yang belum diberi nama. Isi namanya atau hapus tugasnya." : ""}
          </p>
          <button type="button" onClick={onKembali} disabled={pending} className={btn("ghost", "lg", "mt-2 w-full")}>
            Kembali ke cerita tugas
          </button>
        </div>
      </aside>
    </form>
  );
}

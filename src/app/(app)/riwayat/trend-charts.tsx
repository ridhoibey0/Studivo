"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export type DayPoint = {
  tanggal: string;
  label: string; // "Jum 11"
  tidur: number | null;
  stres: number | null;
  reaksi: number | null;
  layar: number | null;
};

// Dua warna saja: biru untuk hari aman, oranye untuk hari yang jadi tanda lelah.
const C = { normal: "#4f3fd8", kena: "#C2410C", netral: "#6b6890", ink: "#1C1A3A", ink2: "#5C5A78", grid: "#E4E2F3" };

type Key = "tidur" | "stres" | "reaksi" | "layar";

type Metrik = {
  key: Key;
  tab: string;
  judul: string;
  satuan: string;
  batas: number | null;
  batasLabel: string;
  kena: (v: number) => boolean;
  catatan: string;
  domain: [number, number];
  ticks?: number[];
};

const koma = (v: number) => String(v).replace(".", ",");

function metrik(baseline: number | null, top: { tidur: number; layar: number; reaksi: number }): Metrik[] {
  return [
    {
      key: "tidur",
      tab: "Tidur",
      judul: "Jam tidur per malam",
      satuan: "jam",
      batas: 6,
      batasLabel: "Batas 6 jam",
      kena: (v) => v < 6,
      catatan: "Tidur kurang dari 6 jam dihitung 1 tanda lelah.",
      domain: [0, top.tidur],
    },
    {
      key: "stres",
      tab: "Stres",
      judul: "Tingkat stres saat check-in",
      satuan: "dari 5",
      batas: 4,
      batasLabel: "Batas 4",
      kena: (v) => v >= 4,
      catatan: "Stres 4 atau 5 dihitung 1 tanda lelah.",
      domain: [0, 5],
      ticks: [0, 1, 2, 3, 4, 5],
    },
    {
      key: "reaksi",
      tab: "Reaksi",
      judul: "Waktu reaksi (nilai tengah 8 ketukan)",
      satuan: "ms",
      batas: baseline,
      batasLabel: baseline ? `Reaksi biasamu ${baseline} ms` : "",
      kena: (v) => baseline !== null && v >= baseline * 1.15,
      catatan: baseline
        ? "Reaksi 15% atau lebih lambat dari biasanya dihitung 1 tanda lelah. Batang lebih tinggi berarti lebih lambat. Hari tes dilewati tidak punya batang."
        : "Reaksi biasamu diambil dari 3 check-in pertama yang memakai tes. Sebelum itu, reaksi belum dihitung sebagai tanda lelah.",
      domain: [0, top.reaksi],
    },
    {
      key: "layar",
      tab: "Layar",
      judul: "Waktu layar per hari",
      satuan: "jam",
      batas: null,
      batasLabel: "",
      kena: () => false,
      catatan: "Hanya dicatat untuk melihat pola. Tidak dihitung sebagai tanda lelah.",
      domain: [0, top.layar],
    },
  ];
}

function DayTick(props: { x?: number | string; y?: number | string; payload?: { value?: string } }) {
  const [hari, tgl] = String(props.payload?.value ?? "").split(" ");
  return (
    <text x={Number(props.x)} y={Number(props.y)} textAnchor="middle" fill={C.ink2} fontSize={12} fontFamily="var(--font-inter)">
      <tspan x={Number(props.x)} dy={10}>
        {hari}
      </tspan>
      <tspan x={Number(props.x)} dy={14}>
        {tgl}
      </tspan>
    </text>
  );
}

/** Satu kartu grafik dengan tab, supaya dashboard tidak berisi empat grafik panjang berturut-turut. */
export function TrenChart({ days, baseline }: { days: DayPoint[]; baseline: number | null }) {
  const reaksiMax = Math.max(0, baseline ?? 0, ...days.map((d) => d.reaksi ?? 0));
  const daftar = metrik(baseline, {
    tidur: Math.max(10, Math.ceil(Math.max(...days.map((d) => d.tidur ?? 0)) / 2) * 2),
    layar: Math.max(10, Math.ceil(Math.max(...days.map((d) => d.layar ?? 0)) / 2) * 2),
    reaksi: Math.ceil((reaksiMax * 1.1) / 100) * 100 || 500,
  });
  const [aktif, setAktif] = useState<Key>("tidur");
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const uid = useId();
  const m = daftar.find((x) => x.key === aktif)!;

  const onKey = (e: KeyboardEvent, i: number) => {
    const arah = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!arah) return;
    e.preventDefault();
    const j = (i + arah + daftar.length) % daftar.length;
    setAktif(daftar[j].key);
    tabs.current[j]?.focus();
  };

  const isi = days.filter((d) => d[aktif] !== null);
  const hariKena = isi.filter((d) => m.kena(d[aktif] as number));
  const rata = isi.length ? isi.reduce((a, d) => a + (d[aktif] as number), 0) / isi.length : null;
  const rataTeks = rata === null ? "–" : aktif === "reaksi" ? `${Math.round(rata)} ms` : `${koma(Math.round(rata * 10) / 10)} ${m.satuan}`;

  return (
    <section aria-labelledby={`${uid}-judul`} className="card p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id={`${uid}-judul`} className="text-lg font-bold">
            Tren 7 hari
          </h2>
          <p className="mt-0.5 text-sm text-ink-2">Pilih data yang mau kamu lihat.</p>
        </div>
        <div role="tablist" aria-label="Data grafik" className="grid w-full grid-cols-4 gap-1 rounded-xl bg-mist p-1 sm:w-auto">
          {daftar.map((x, i) => {
            const on = x.key === aktif;
            return (
              <button
                key={x.key}
                ref={(el) => {
                  tabs.current[i] = el;
                }}
                id={`${uid}-tab-${x.key}`}
                type="button"
                role="tab"
                aria-selected={on}
                aria-controls={`${uid}-panel`}
                tabIndex={on ? 0 : -1}
                onClick={() => setAktif(x.key)}
                onKeyDown={(e) => onKey(e, i)}
                className={`h-11 rounded-lg px-4 text-sm font-semibold transition-colors ${
                  on ? "bg-white text-ink shadow-sm" : "text-ink-2 hover:text-ink"
                }`}
              >
                {x.tab}
              </button>
            );
          })}
        </div>
      </div>

      <div id={`${uid}-panel`} role="tabpanel" aria-labelledby={`${uid}-tab-${aktif}`} className="mt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <p className="text-[15px] font-semibold">{m.judul}</p>
          <p className="text-sm text-ink-2">
            Rata-rata <b className="font-bold tabular-nums text-ink">{rataTeks}</b>
          </p>
        </div>

        <div className="mt-4 h-60">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart data={days} margin={{ top: 8, right: 4, left: -12, bottom: 0 }} barCategoryGap="24%">
              <CartesianGrid vertical={false} stroke={C.grid} />
              <XAxis dataKey="label" tick={DayTick} height={38} interval={0} tickLine={false} axisLine={{ stroke: C.grid }} />
              <YAxis
                domain={m.domain}
                ticks={m.ticks}
                allowDecimals={false}
                tick={{ fill: C.ink2, fontSize: 12 }}
                tickLine={false}
                axisLine={false}
                width={44}
              />
              <Tooltip
                cursor={{ fill: "rgb(37 99 235 / 0.06)" }}
                content={(p) => {
                  if (!p.active || !p.payload?.length) return null;
                  const d = p.payload[0].payload as DayPoint;
                  const v = d[aktif];
                  return (
                    <div className="rounded-xl border border-line bg-white px-3 py-2 text-xs shadow-lg">
                      <p className="font-semibold text-ink">{d.label}</p>
                      <p className="mt-1 tabular-nums text-ink-2">
                        {v === null ? "Tidak check-in" : `${koma(v)} ${m.satuan}`}
                        {v !== null && m.kena(v) ? " · tanda lelah" : ""}
                      </p>
                    </div>
                  );
                }}
              />
              {m.batas !== null && <ReferenceLine y={m.batas} stroke={C.ink} strokeDasharray="5 4" strokeWidth={1.25} />}
              <Bar dataKey={aktif} radius={[6, 6, 0, 0]} maxBarSize={44} isAnimationActive={false}>
                {days.map((d) => {
                  const v = d[aktif];
                  return <Cell key={d.tanggal} fill={v !== null && m.kena(v) ? C.kena : aktif === "layar" ? C.netral : C.normal} />;
                })}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-ink-2">
          {aktif !== "layar" && (
            <>
              <li className="flex items-center gap-1.5">
                <span aria-hidden className="size-2.5 rounded-sm" style={{ background: C.normal }} />
                Dalam batas
              </li>
              <li className="flex items-center gap-1.5">
                <span aria-hidden className="size-2.5 rounded-sm" style={{ background: C.kena }} />
                Tanda lelah
              </li>
            </>
          )}
          {m.batasLabel && (
            <li className="flex items-center gap-1.5">
              <span aria-hidden className="w-4 border-t-2 border-dashed" style={{ borderColor: C.ink }} />
              {m.batasLabel}
            </li>
          )}
        </ul>

        <p className="mt-4 rounded-xl bg-mist px-4 py-3 text-sm leading-relaxed text-ink">
          {m.catatan}
          {aktif !== "layar" && m.batas !== null && (
            <>
              {" "}
              <b className="font-semibold">
                {hariKena.length ? `Tanda lelah: ${hariKena.map((d) => d.label).join(", ")}.` : "Minggu ini tidak ada tanda lelah dari data ini."}
              </b>
            </>
          )}
        </p>
      </div>
    </section>
  );
}

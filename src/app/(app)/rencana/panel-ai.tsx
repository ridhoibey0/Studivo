import Image from "next/image";
import { IconAlert, IconChat, IconCheck } from "@/components/app/icons";
import { fromMin, idTime } from "@/lib/time";
import type { TimelineSesi } from "./plan-timeline";

// Panel di atas rencana: jadwal dari aturan tetap, alasan dari AI, dan apa yang sudah diperiksa.
// Pemeriksaan dihitung dari sesi yang sedang tampil, jadi ikut berubah saat pengguna mengubah durasi.
// Ikon papan centang sama dengan butir "Rencana dari AI" di halaman depan, supaya AI punya satu penanda.

type Props = {
  sumber: "ai" | "cadangan";
  alasanCadangan?: string | null;
  jumlahTugas: number;
  pesan?: string;
  /** Label penyesuaian dari umpan balik malam sebelumnya, sudah dalam huruf kecil. */
  dariUmpan?: string | null;
  sesi: TimelineSesi[];
  batasSesi: number;
  stopMin: number;
  jamBerhenti: string;
  jumlahDitunda: number;
};

type Cek = { ok: boolean; teks: string };

function periksa({ sesi, batasSesi, stopMin, jamBerhenti, jumlahDitunda }: Props): Cek[] {
  if (sesi.length === 0) return [{ ok: true, teks: "Tidak ada sesi yang melewati jam berhenti" }];
  const terpanjang = Math.max(...sesi.map((s) => s.durasi));
  const akhir = Math.max(...sesi.map((s) => s.start + s.durasi));
  const jeda = sesi.slice(1).map((s, i) => s.start - (sesi[i].start + sesi[i].durasi));
  const out: Cek[] = [
    { ok: terpanjang <= batasSesi, teks: `Tiap sesi paling lama ${batasSesi} menit` },
  ];
  if (jeda.length) {
    const terpendek = Math.min(...jeda);
    out.push({ ok: terpendek >= 5, teks: `Jeda antarsesi paling sedikit ${Math.max(terpendek, 0)} menit` });
  }
  out.push({
    ok: akhir <= stopMin,
    teks:
      akhir === stopMin
        ? `Selesai tepat di jam berhenti ${idTime(jamBerhenti)}`
        : `Selesai ${idTime(fromMin(akhir))}, ${akhir < stopMin ? "sebelum" : "melewati"} jam berhenti ${idTime(jamBerhenti)}`,
  });
  out.push({
    ok: true,
    teks: jumlahDitunda ? `${jumlahDitunda} tugas ditunda karena tidak muat` : "Semua tugas dapat jadwal malam ini",
  });
  return out;
}

export function PanelAI(props: Props) {
  const ai = props.sumber === "ai";
  const cek = periksa(props);
  return (
    <section aria-labelledby="panel-ai-judul" className="rounded-2xl border border-iris/25 bg-sky/50 p-4 sm:p-5">
      <div className="flex items-start gap-3.5">
        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-white">
          {ai ? (
            <Image src="/stiker/ikon-daftar.webp" alt="" width={107} height={135} className="h-8 w-auto" />
          ) : (
            <IconAlert className="size-6 text-amber-600" />
          )}
        </span>
        <div className="min-w-0">
          <h3 id="panel-ai-judul" className="font-bold text-ink">
            {ai ? `Rencana untuk ${props.jumlahTugas} tugas, alasannya ditulis AI` : "Alasan ditulis tanpa AI"}
          </h3>
          <p className="mt-0.5 text-sm leading-relaxed text-ink-2">
            {ai
              ? "Studivo menghitung urutan dan jamnya dari tanda Dahulukan, tenggat, batas sesi, dan jam berhenti. Setelah itu AI menulis alasan tiap sesi tanpa mengubah jadwalnya."
              : `${props.alasanCadangan || "Rencana ini dibuat tanpa AI, misalnya dari data contoh."} Jadwalnya tetap dihitung Studivo dengan aturan yang sama, dan alasannya diambil dari aturan itu juga.`}
          </p>
        </div>
      </div>

      {ai && props.pesan && (
        <p className="mt-4 rounded-xl bg-white px-4 py-3 text-[15px] leading-relaxed text-ink">
          <span className="mr-1.5 font-semibold text-iris">Ringkasan AI:</span>
          {props.pesan}
        </p>
      )}

      {props.dariUmpan && (
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-violet-700">
          <IconChat className="size-3.5" />
          Disesuaikan dari umpan balik: {props.dariUmpan}
        </p>
      )}

      <h4 className="mt-4 text-sm font-semibold text-ink">Dicek Studivo</h4>
      <ul className="mt-2 grid gap-x-5 gap-y-1.5 sm:grid-cols-2">
        {cek.map((c) => (
          <li key={c.teks} className={`flex items-start gap-2 text-[13px] leading-snug ${c.ok ? "text-ink-2" : "font-semibold text-red-700"}`}>
            {c.ok ? (
              <IconCheck className="mt-px size-4 shrink-0 text-green-600" />
            ) : (
              <IconAlert className="mt-px size-4 shrink-0 text-red-600" />
            )}
            <span>
              <span className="sr-only">{c.ok ? "Lolos: " : "Belum lolos: "}</span>
              {c.teks}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

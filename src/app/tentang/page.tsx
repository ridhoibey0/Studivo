import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { SiteHeader } from "@/components/landing/site-header";
import { SiteFooter } from "@/components/landing/closing";
import {
  IconAlert,
  IconBrain,
  IconShield,
  IconRencana,
} from "@/components/app/icons";
import { CardTitle, type Tone } from "@/components/ui";
import { BREAK_MIN, REACTION, SESSION_LIMIT_MIN, THRESHOLDS } from "@/lib/fatigue";
import { LAYAR_BANYAK_JAM } from "@/lib/plan/jeda";

export const metadata: Metadata = { title: "Tentang hasil ini · Studivo" };

const TOC: {
  id: string;
  label: string;
  sub: string;
  icon: ReactNode;
  tone: Tone;
}[] = [
  {
    id: "aturan",
    label: "Cara saran rencana dipilih",
    sub: "Dihitung tanpa AI",
    icon: <IconBrain />,
    tone: "violet",
  },
  {
    id: "ai",
    label: "Cara kerja AI",
    sub: "Hanya untuk menyusun sesi",
    icon: <IconRencana />,
    tone: "blue",
  },
  {
    id: "batasan",
    label: "Batasan",
    sub: "Yang belum bisa dipastikan",
    icon: <IconAlert />,
    tone: "amber",
  },
  {
    id: "privasi",
    label: "Data dan privasi",
    sub: "Apa yang disimpan dan untuk apa",
    icon: <IconShield />,
    tone: "teal",
  },
];

export default function TentangPage() {
  return (
    <>
      <SiteHeader />
      <main
        id="isi"
        className="mx-auto max-w-6xl px-4 pb-24 pt-10 sm:px-6 md:pt-14"
      >
        <h1 className="mt-2 max-w-3xl text-[32px] font-extrabold leading-tight tracking-tight text-balance sm:text-[44px]">
          Cara Studivo memilih jenis rencana dan menyusun sesi belajar
        </h1>
        <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-ink-2">
          Studivo membantu mengatur jam belajar malam. Studivo tidak bisa
          mendiagnosis apa pun. Di halaman ini ada aturan yang dipakai, tugas
          AI, batasan, dan data yang disimpan.
        </p>

        <div className="mt-10 grid gap-8 lg:grid-cols-[16rem_1fr] lg:gap-10">
          <nav
            aria-label="Isi halaman"
            className="lg:sticky lg:top-32 lg:self-start"
          >
            <ol className="card flex flex-wrap gap-1 p-2 lg:flex-col">
              {TOC.map((t) => (
                <li key={t.id}>
                  <a
                    href={`#${t.id}`}
                    className="flex min-h-11 items-center gap-2.5 rounded-lg px-3 py-1.5 text-sm font-medium text-ink hover:bg-mist hover:text-iris"
                  >
                    {t.label}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <div className="space-y-5">
            <Section id="aturan" title="Cara saran rencana dipilih">
              <p>
                Studivo memeriksa tiga tanda lelah dengan aturan tetap,{" "}
                <b>tanpa AI</b>, supaya kamu bisa memeriksanya sendiri:
              </p>
              <Table
                head={["Tanda lelah", "Dihitung"]}
                rows={[
                  [`Tidur kurang dari ${THRESHOLDS.sleepHours} jam`, "1 tanda"],
                  [`Stres ${THRESHOLDS.stress} atau 5 (skala 1 sampai 5)`, "1 tanda"],
                  [
                    `Reaksi ${THRESHOLDS.reactionSlowdownPct}% atau lebih lambat dari reaksi biasamu`,
                    "1 tanda",
                  ],
                ]}
              />
              <p>
                Tanpa tanda lelah, Studivo menyarankan{" "}
                <b className="text-rendah">rencana biasa</b>. Satu tanda:{" "}
                <b className="text-sedang">rencana ringan</b>. Dua atau tiga
                tanda: <b className="text-berat">rencana paling ringan</b>.
                Waktu layar tampil di dashboard, tapi tidak dihitung sebagai
                tanda lelah.
              </p>
              <h3 className="pt-2 text-base font-bold text-ink">
                Tes reaksi dan reaksi biasamu
              </h3>
              <p>
                Lingkaran muncul setelah jeda acak {REACTION.minDelayMs / 1000}{" "}
                sampai {REACTION.maxDelayMs / 1000} detik. Tes dimulai dengan{" "}
                {REACTION.practice} kali latihan yang tidak dicatat, lalu{" "}
                {REACTION.trials} kali yang dicatat. Ketukan sebelum lingkaran muncul
                dihitung salah mulai, dan percobaan itu diulang. Ketukan{" "}
                {REACTION.slowMs} ms atau lebih dihitung lambat.
              </p>
              <p>
                Hasil tiap tes adalah nilai tengah dari {REACTION.trials} ketukan,
                supaya satu ketukan yang meleset tidak mengubah hasil. Reaksi
                biasamu diambil dari {REACTION.baselineCheckins} check-in
                pertama. Sampai ketiganya terkumpul, reaksi belum dihitung
                sebagai tanda lelah.
              </p>
              <p>
                Tes reaksi boleh dilewati. Kalau dilewati, saran rencana malam
                itu hanya memakai jam tidur dan stres.
              </p>
              <h3 className="pt-2 text-base font-bold text-ink">
                Batas satu sesi belajar
              </h3>
              <Table
                head={["Jenis rencana", "Maks. per sesi", "Jeda antar sesi"]}
                rows={[
                  ["Biasa", `${SESSION_LIMIT_MIN.rendah} menit`, `${BREAK_MIN.rendah} menit`],
                  ["Ringan", `${SESSION_LIMIT_MIN.sedang} menit`, `${BREAK_MIN.sedang} menit`],
                  ["Paling ringan", `${SESSION_LIMIT_MIN.tinggi} menit`, `${BREAK_MIN.tinggi} menit`],
                ]}
              />
              <h3 className="pt-2 text-base font-bold text-ink">
                Isi jeda
              </h3>
              <p>
                Saat jeda, timer menampilkan 2 sampai 3 kegiatan dan jam kamu
                kembali belajar. Kegiatannya dipilih dari check-in malam itu
                dengan aturan tetap, tanpa AI:
              </p>
              <Table
                head={["Kalau", "Kegiatan yang didahulukan"]}
                rows={[
                  [`Waktu layar ${LAYAR_BANYAK_JAM} jam atau lebih`, "Istirahat mata: lihat benda jauh 20 detik, 3 kali"],
                  [`Stres ${THRESHOLDS.stress} atau 5`, "Latihan napas: tarik 4 hitungan, hembuskan 6 hitungan"],
                  ["Sudah 2 sesi atau lebih", "Peregangan bahu dan leher"],
                  ["Jeda 15 menit atau lebih", "Jalan keluar kamar tanpa ponsel"],
                  [`Tidur kurang dari ${THRESHOLDS.sleepHours} jam`, "Berdiri dan minum air"],
                  [`Reaksi ${THRESHOLDS.reactionSlowdownPct}% lebih lambat dari biasanya`, "Istirahat mata didahulukan"],
                ]}
              />
              <p>
                Setiap kegiatan bisa kamu tandai sudah dilakukan. Kegiatan yang
                sudah disarankan 3 kali atau lebih tapi kamu lakukan kurang dari
                sepertiganya akan turun ke bawah dan diganti kegiatan lain.
                Riwayatnya diambil dari 14 hari terakhir.
              </p>
              <p>
                Timer juga membaca sesi yang baru selesai. Kalau kamu pindah tab
                2 kali atau lebih, menahan timer 2 kali atau lebih, atau rencana
                paling ringan disarankan dan ini sudah jeda kedua, timer menawarkan tambahan
                5 menit jeda. Saat jeda habis, kamu bisa memilih
                &ldquo;Masih capek&rdquo; untuk menambah 5 menit. Kedua tawaran
                hanya muncul kalau rencanamu masih selesai sebelum jam berhenti.
              </p>
            </Section>

            <Section id="ai" title="Cara kerja AI">
              <p>
                AI membaca cerita tugasmu dan menyusun sesi. Jenis rencana{" "}
                <b>tidak</b> ditentukan AI. Server Studivo memanggil model
                bahasa lewat SumoPod. Tidak ada model yang dilatih dengan
                datamu.
              </p>
              <p>
                Server mengirim jenis rencana, jam berhenti, jam sekarang, dan
                cerita tugasmu. Nama dan email tidak ikut. Cerita tugas dibaca
                sebagai daftar tugas, jadi kalimat perintah di dalamnya tidak
                dijalankan.
              </p>
              <h3 className="pt-2 text-base font-bold text-ink">
                Lima pemeriksaan sebelum rencana tampil
              </h3>
              <ol className="list-decimal space-y-1 pl-5">
                <li>Bentuk balasan sesuai skema.</li>
                <li>Durasi positif dan tidak melewati batas sesi untuk jenis rencanamu.</li>
                <li>Sesi tidak bertabrakan dan berjeda minimal 5 menit.</li>
                <li>
                  Semua sesi selesai sebelum jam berhenti, termasuk bila lewat
                  tengah malam.
                </li>
                <li>Setiap sesi dan setiap tugas yang ditunda punya alasan.</li>
              </ol>
              <p>
                Kalau AI gagal, terlalu lama, atau hasilnya tetap tidak lolos
                setelah dicoba ulang sekali, Studivo memakai{" "}
                <b>rencana cadangan</b>. Tugas diurutkan dari tenggat terdekat,
                dipecah sesuai batas sesi, lalu dipotong di jam berhenti.
                Halaman rencana memberi tanda kalau yang tampil rencana
                cadangan. Tiap akun bisa meminta 10 rencana per jam.
              </p>
            </Section>

            <Section id="batasan" title="Batasan">
              <ul className="list-disc space-y-2 pl-5">
                <li>
                  Ambang {THRESHOLDS.sleepHours} jam, stres {THRESHOLDS.stress},
                  dan {THRESHOLDS.reactionSlowdownPct}% adalah aturan awal yang
                  kami tetapkan sendiri. Angka ini{" "}
                  <b>belum divalidasi secara medis</b>.
                </li>
                <li>
                  Waktu reaksi di browser dipengaruhi perangkat dan koneksi,
                  jadi hasilmu hanya dibandingkan dengan hasilmu sendiri. Pakai
                  perangkat yang sama setiap hari.
                </li>
                <li>
                  Jam tidur dan stres kamu isi sendiri, jadi bisa meleset.
                </li>
                <li>
                  Studivo tidak memberi diagnosis atau saran medis. Kalau kamu
                  lelah berminggu-minggu, bicarakan dengan tenaga kesehatan.
                </li>
              </ul>
            </Section>

            <Section id="privasi" title="Data dan privasi">
              <Table
                head={["Data", "Untuk apa"]}
                rows={[
                  [
                    "Email, nama, password (hash bcrypt)",
                    "Masuk ke akunmu. Password tidak pernah disimpan sebagai teks biasa.",
                  ],
                  [
                    "Check-in: tidur, stres, layar, waktu reaksi",
                    "Memilih jenis rencana, menghitung reaksi biasamu, dan dashboard 7 hari.",
                  ],
                  [
                    "Cerita tugas dan rencana",
                    "Hanya untuk riwayat rencanamu.",
                  ],
                  [
                    "Umpan balik: membantu atau tidak, catatan, jumlah sesi selesai",
                    "Ringkasan di dashboard. Tidak dikirim ke AI.",
                  ],
                  [
                    "Rekap timer: menit fokus, jeda diambil dan ditambah, berapa kali ditahan dan tab ditinggal, kegiatan jeda yang kamu tandai",
                    "Kartu timer dan pola minggu ini di dashboard. Isi tab lain tidak pernah dibaca, hanya dihitung kapan tab Studivo ditinggalkan.",
                  ],
                  [
                    "Jam bangun besok (boleh kosong)",
                    "Menghitung sisa waktu tidur di halaman rencana. Hanya tersimpan di browsermu, tidak dikirim ke server atau AI.",
                  ],
                ]}
              />
              <p>
                Setiap query ke database lewat satu fungsi yang menambahkan id
                akunmu dari sesi login, jadi pengguna lain tidak bisa membuka
                datamu. Kunci API ada di server dan tidak ikut terkirim ke
                browser. Timer yang sedang berjalan tersimpan di browsermu.
                Server hanya menerima rekapnya setelah malam selesai.
              </p>
              <p>
                Kamu bisa mengunduh semua datamu sebagai file CSV, atau
                menghapus akun beserta semua datanya, dari halaman{" "}
                <Link
                  href="/pengaturan"
                  className="font-medium text-iris underline-offset-2 hover:underline"
                >
                  pengaturan
                </Link>
                . Akun demo hanya berisi data contoh, dan setiap data contoh
                diberi label di layar.
              </p>
            </Section>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  const t = TOC.find((x) => x.id === id);
  return (
    <section
      id={id}
      aria-labelledby={`${id}-judul`}
      className="card scroll-mt-28 p-6 sm:p-8"
    >
      <CardTitle
        id={`${id}-judul`}
        icon={t?.icon}
        tone={t?.tone}
        title={title}
        sub={t?.sub}
      />
      <div className="mt-5 space-y-4 text-[15px] leading-relaxed text-ink-2">
        {children}
      </div>
    </section>
  );
}

function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-line">
      <table className="w-full text-left text-sm">
        <thead className="bg-mist text-xs text-ink-2">
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="px-4 py-2.5 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line text-ink">
          {rows.map((r) => (
            <tr key={r[0]}>
              {r.map((c, i) => (
                <td key={i} className="px-4 py-3 align-top">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

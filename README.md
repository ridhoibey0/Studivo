# Studivo

Studivo membantu mahasiswa menyusun rencana belajar malam yang sesuai dengan kondisi badan malam itu, lalu berhenti tepat waktu supaya tidurnya cukup.

Setiap malam alurnya sama:

1. **Check-in kondisi.** Isi jam tidur semalam, tingkat stres (1 sampai 5), dan lama menatap layar, lalu ikuti tes reaksi sekitar satu menit. Studivo menghitung tanda lelah dengan aturan tetap dan menyarankan rencana biasa, ringan, atau paling ringan.
2. **Susun rencana.** Tulis tugas dengan kalimat biasa, misalnya "Kuis Statistika besok jam 8 pagi". Gemini membaca cerita menjadi daftar yang bisa diperiksa. Studivo menghitung sesi dan jeda dengan aturan tetap, lalu Gemini memberi alasan untuk tiap sesi dan tugas yang ditunda.
3. **Jalankan timer.** Sesi dan jeda berjalan satu per satu. Saat jeda, Studivo menyarankan kegiatan yang cocok dengan kondisi malam itu.
4. **Tutup malam.** Lihat rincian tiap sesi dan jawab satu pertanyaan: apakah rencana malam ini membantu?

Dashboard merangkum pola 7 hari terakhir: tidur, stres, waktu reaksi, waktu layar, dan hasil tiap sesi.

## Fitur

### Check-in dan saran rencana

- Tes reaksi: 2 latihan, lalu 8 percobaan yang dicatat. Hasilnya nilai tengah, supaya satu ketukan meleset tidak mengubah hasil. Tes boleh dilewati.
- Reaksi hanya dibandingkan dengan reaksi biasamu sendiri (dari 3 check-in pertama), karena kecepatan ketukan dipengaruhi perangkat.
- Tiga tanda lelah: tidur kurang dari 6 jam, stres 4 atau 5, reaksi 15% atau lebih lambat dari biasanya.

| Tanda lelah | Saran | Sesi paling lama | Jeda antar sesi |
| --- | --- | --- | --- |
| 0 | Rencana biasa | 50 menit | 5 menit |
| 1 | Rencana ringan | 35 menit | 10 menit |
| 2 atau 3 | Rencana paling ringan | 25 menit | 15 menit |

Ambang ini aturan awal buatan tim dan belum diuji secara medis. Studivo bukan alat diagnosis.

### Rencana belajar

- Jam berhenti dihitung mundur dari jam bangun dan target tidur, dan bisa diganti untuk satu malam.
- Mode "Cukup untuk malam ini": hanya tugas bertenggat dalam 24 jam yang dijadwalkan.
- Jadwal dihitung dengan aturan tetap dan diperiksa sebelum tampil: bentuk data, durasi sesi, jeda minimal 5 menit, semua sesi selesai sebelum jam berhenti (termasuk lewat tengah malam), dan tidak ada tugas yang hilang. Gemini hanya menulis alasan dan ringkasan.
- Kalau AI gagal atau hasilnya tidak lolos, Studivo menyusun rencana cadangan tanpa AI.

### Timer fokus

- Timer tetap berjalan setelah halaman dimuat ulang, dan bisa ditahan atau dilewati.
- Jeda pintar: 2 sampai 3 kegiatan dipilih dari check-in malam itu, misalnya istirahat mata kalau waktu layar banyak atau latihan napas kalau stres tinggi. Ada panduan istirahat mata 3 × 20 detik.
- Kegiatan jeda bisa dinilai "Ya, membantu" atau "Kurang", dan urutan saran berikutnya mengikuti nilai itu.
- **Penyesuaian jadwal tanpa AI**: kalau sisa rencana akan selesai lewat jam berhenti, Studivo mengusulkan sesi dipendekkan atau ditunda. Jam berhenti tidak berubah, server memeriksa ulang usulannya, dan pengguna boleh menolak.

### Dashboard

- Tren 7 hari: tidur, stres, waktu reaksi, dan waktu layar.
- Kartu "Tiap sesi, 7 hari terakhir": satu baris per malam, satu potongan per sesi.
- Pengamatan dari data sesi dengan aturan tetap, misalnya sesi yang dimulai lebih awal lebih sering tuntas. Setiap pengamatan menyebut aturannya dan bahwa ini bukan sebab-akibat.

### Lainnya

- Akun demo dengan 7 hari data contoh berlabel "Data contoh", bisa dicoba tanpa daftar dari halaman masuk.
- Pengaturan: jam tidur, unduh semua data sebagai CSV, hapus riwayat kegiatan jeda, hapus semua data.
- Bisa dipasang sebagai aplikasi (PWA) dan nyaman dipakai di ponsel maupun laptop.

## Privasi dan keamanan

- Password disimpan sebagai hash bcrypt.
- Setiap query database difilter dengan ID pengguna dari sesi login lewat satu fungsi pembantu (`whereUser` di `src/lib/dal.ts`). Ada test yang memeriksa aturan ini.
- Yang dikirim ke AI hanya cerita tugas, jam, dan jenis rencana. Nama, email, dan catatan pengguna tidak ikut.
- Teks dari pengguna diperlakukan sebagai data, jadi kalimat perintah di dalamnya tidak dijalankan.
- Kunci API hanya ada di environment variable server.

## Teknologi

| Bagian | Yang dipakai |
| --- | --- |
| Aplikasi | Next.js 16 (App Router, Cache Components), React 19, TypeScript |
| Tampilan | Tailwind CSS 4, Recharts untuk grafik |
| Database | PostgreSQL lewat Prisma 7 dan `@prisma/adapter-pg` |
| Login | Sesi JWT (`jose`) di cookie httpOnly, password dengan `bcryptjs` |
| AI | Gemini API, balasan JSON divalidasi dengan `zod` |
| Test | `node:test` + `tsx` |

## Menjalankan di komputer sendiri

Butuh Node.js 20 atau lebih baru.

```bash
npm install
cp .env.example .env
```

Isi `.env`:

| Variabel | Isi |
| --- | --- |
| `DATABASE_URL` | URL PostgreSQL. Untuk lokal, pakai URL yang dicetak `npm run db:dev` |
| `SESSION_SECRET` | String acak minimal 32 karakter |
| `GEMINI_API_KEY` | Kunci API Gemini. Kosongkan untuk memakai jalur tanpa AI |
| `GEMINI_MODEL` | Model Gemini, bawaan `gemini-3.5-flash-lite` |
| `DATABASE_POOL_MAX` | Opsional, ukuran pool koneksi per proses (bawaan 5) |

Lalu siapkan database dan jalankan aplikasi:

```bash
npm run db:dev       # database PostgreSQL lokal (prisma dev)
npm run db:migrate   # terapkan migrasi
npm run dev          # buka http://localhost:3000
```

## Perintah lain

| Perintah | Fungsi |
| --- | --- |
| `npm test` | Menjalankan test aturan jadwal, zona waktu, lintas tengah malam, timer, otorisasi, dan validasi output AI |
| `npm run lint` | ESLint |
| `npm run build` | Build produksi |
| `npm start` | Menjalankan hasil build |

## Struktur folder

```
src/
  app/
    page.tsx            Landing page
    masuk/              Daftar, masuk, dan akun demo
    tentang/            Cara kerja, batasan, dan data yang disimpan
    (app)/
      dashboard/        Pola 7 hari dan kartu tiap sesi
      checkin/          Isian kondisi dan tes reaksi
      rencana/          Menyusun rencana; sesi/ untuk timer fokus
      pengaturan/       Jam tidur, unduh CSV, hapus data
  lib/
    dal.ts              Semua akses database, difilter per pengguna
    fatigue.ts          Aturan tanda lelah
    pola-sesi.ts        Pengamatan dari data sesi
    plan/               Prompt AI, validasi, rencana cadangan, timer, jeda, penyesuaian jadwal
  components/           Komponen tampilan
prisma/                 Skema dan migrasi database
```

## Deploy

Studivo dirancang untuk Vercel dengan PostgreSQL (misalnya Neon). Isi environment variable yang sama di Vercel, lalu jalankan `npm run db:migrate` ke database produksi setiap ada migrasi baru.

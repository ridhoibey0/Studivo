-- Tugas lintas malam, untuk Kalender dan tugas yang dibawa ke malam berikutnya.

-- CreateEnum
CREATE TYPE "StatusTugas" AS ENUM ('aktif', 'selesai');

-- CreateTable
CREATE TABLE "tugas" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "judul" TEXT NOT NULL,
    "tenggat_tanggal" TEXT,
    "tenggat_jam" TEXT,
    "estimasi_menit" INTEGER NOT NULL,
    "sisa_menit" INTEGER NOT NULL,
    "dahulukan" BOOLEAN NOT NULL DEFAULT false,
    "status" "StatusTugas" NOT NULL DEFAULT 'aktif',
    "tanggal_rencana" TEXT,
    "waktu_selesai" TIMESTAMP(3),
    "data_contoh" BOOLEAN NOT NULL DEFAULT false,
    "waktu_dibuat" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "waktu_diubah" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tugas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "tugas_user_id_status_idx" ON "tugas"("user_id", "status");

-- CreateIndex
CREATE INDEX "tugas_user_id_tenggat_tanggal_idx" ON "tugas"("user_id", "tenggat_tanggal");

-- AddForeignKey
ALTER TABLE "tugas" ADD CONSTRAINT "tugas_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

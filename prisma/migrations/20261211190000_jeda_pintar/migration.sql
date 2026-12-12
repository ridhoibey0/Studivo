-- AlterTable
ALTER TABLE "rekap_sesi" ADD COLUMN     "jeda_ditambah_menit" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "kegiatan_jeda" JSONB;

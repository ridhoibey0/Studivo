-- Tes reaksi boleh dilewati
ALTER TABLE "checkins" ALTER COLUMN "median_reaksi_ms" DROP NOT NULL;

-- Jam bangun dan target tidur untuk menghitung jam berhenti
ALTER TABLE "users" ADD COLUMN     "jam_bangun" TEXT,
ADD COLUMN     "target_tidur_menit" INTEGER NOT NULL DEFAULT 480;

-- CreateEnum
CREATE TYPE "TingkatLelah" AS ENUM ('rendah', 'sedang', 'tinggi');

-- CreateEnum
CREATE TYPE "SumberRencana" AS ENUM ('ai', 'cadangan');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "hash_password" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "is_demo" BOOLEAN NOT NULL DEFAULT false,
    "waktu_dibuat" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "checkins" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "tanggal" TEXT NOT NULL,
    "jam_tidur" DOUBLE PRECISION NOT NULL,
    "stres" INTEGER NOT NULL,
    "jam_layar" DOUBLE PRECISION NOT NULL,
    "median_reaksi_ms" INTEGER NOT NULL,
    "jumlah_lambat" INTEGER NOT NULL,
    "percobaan_ms" INTEGER[],
    "baseline_ms" INTEGER,
    "poin" INTEGER NOT NULL,
    "tingkat_lelah" "TingkatLelah" NOT NULL,
    "alasan" TEXT NOT NULL,
    "data_contoh" BOOLEAN NOT NULL DEFAULT false,
    "waktu_dibuat" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "checkins_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plans" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "checkin_id" TEXT,
    "jam_berhenti" TEXT NOT NULL,
    "mode_cukup" BOOLEAN NOT NULL,
    "cerita_tugas" TEXT NOT NULL,
    "hasil" JSONB NOT NULL,
    "sumber" "SumberRencana" NOT NULL,
    "data_contoh" BOOLEAN NOT NULL DEFAULT false,
    "waktu_dibuat" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plan_requests" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "waktu_dibuat" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plan_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "checkins_user_id_tanggal_key" ON "checkins"("user_id", "tanggal");

-- CreateIndex
CREATE INDEX "plans_user_id_waktu_dibuat_idx" ON "plans"("user_id", "waktu_dibuat");

-- CreateIndex
CREATE INDEX "plan_requests_user_id_waktu_dibuat_idx" ON "plan_requests"("user_id", "waktu_dibuat");

-- AddForeignKey
ALTER TABLE "checkins" ADD CONSTRAINT "checkins_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plans" ADD CONSTRAINT "plans_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plans" ADD CONSTRAINT "plans_checkin_id_fkey" FOREIGN KEY ("checkin_id") REFERENCES "checkins"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_requests" ADD CONSTRAINT "plan_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

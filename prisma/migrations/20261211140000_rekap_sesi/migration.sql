-- CreateTable
CREATE TABLE "rekap_sesi" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "plan_id" TEXT NOT NULL,
    "fokus_menit" INTEGER NOT NULL,
    "sesi_tuntas" INTEGER NOT NULL,
    "sesi_total" INTEGER NOT NULL,
    "jeda_diambil" INTEGER NOT NULL,
    "kali_ditahan" INTEGER NOT NULL,
    "kali_tinggal_tab" INTEGER NOT NULL,
    "data_contoh" BOOLEAN NOT NULL DEFAULT false,
    "waktu_dibuat" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "waktu_diubah" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rekap_sesi_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "rekap_sesi_plan_id_key" ON "rekap_sesi"("plan_id");

-- CreateIndex
CREATE INDEX "rekap_sesi_user_id_waktu_dibuat_idx" ON "rekap_sesi"("user_id", "waktu_dibuat");

-- AddForeignKey
ALTER TABLE "rekap_sesi" ADD CONSTRAINT "rekap_sesi_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rekap_sesi" ADD CONSTRAINT "rekap_sesi_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

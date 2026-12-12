-- CreateTable
CREATE TABLE "umpan_balik" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "plan_id" TEXT NOT NULL,
    "membantu" BOOLEAN NOT NULL,
    "catatan" TEXT,
    "sesi_selesai" INTEGER NOT NULL,
    "sesi_total" INTEGER NOT NULL,
    "data_contoh" BOOLEAN NOT NULL DEFAULT false,
    "waktu_dibuat" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "umpan_balik_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "umpan_balik_plan_id_key" ON "umpan_balik"("plan_id");

-- CreateIndex
CREATE INDEX "umpan_balik_user_id_waktu_dibuat_idx" ON "umpan_balik"("user_id", "waktu_dibuat");

-- AddForeignKey
ALTER TABLE "umpan_balik" ADD CONSTRAINT "umpan_balik_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "umpan_balik" ADD CONSTRAINT "umpan_balik_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

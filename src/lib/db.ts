import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

// Satu klien untuk seluruh proses. Saat dev, simpan di globalThis supaya
// hot reload tidak membuka koneksi baru setiap kali file berubah.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL belum diatur.");
  // Pool kecil: satu halaman membuka beberapa kueri paralel, dan `prisma dev` hanya menerima
  // 10 koneksi. Pool bawaan pg (10) bisa menghabiskan jatah itu sehingga koneksi terakhir
  // ditutup server dan kueri berikutnya gagal (P1017). Di serverless pun pool kecil lebih aman.
  const max = Number(process.env.DATABASE_POOL_MAX) || 5;
  return new PrismaClient({ adapter: new PrismaPg({ connectionString, max }) });
}

export const prisma = globalForPrisma.prisma ?? createClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

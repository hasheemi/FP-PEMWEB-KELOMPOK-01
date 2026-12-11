-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('WARGA', 'PEMBINA');

-- CreateEnum
CREATE TYPE "Satuan" AS ENUM ('KG', 'PCS');

-- CreateEnum
CREATE TYPE "StatusSetoran" AS ENUM ('DIAJUKAN', 'DISETUJUI', 'DITOLAK', 'DIBATALKAN', 'SELESAI');

-- CreateEnum
CREATE TYPE "StatusPenukaran" AS ENUM ('DIAJUKAN', 'DIPROSES', 'SELESAI', 'DITOLAK');

-- CreateTable
CREATE TABLE "User" (
    "id" SERIAL NOT NULL,
    "nama" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "noHp" TEXT,
    "role" "Role" NOT NULL DEFAULT 'WARGA',
    "poin" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Grup" (
    "id" SERIAL NOT NULL,
    "nama" TEXT NOT NULL,
    "alamat" TEXT,
    "kodeUndangan" TEXT NOT NULL,
    "pembinaId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Grup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GrupAnggota" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "grupId" INTEGER NOT NULL,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GrupAnggota_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Kategori" (
    "id" SERIAL NOT NULL,
    "nama" TEXT NOT NULL,
    "satuan" "Satuan" NOT NULL DEFAULT 'KG',
    "poinPerSatuan" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "pembinaId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Kategori_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Setoran" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "grupId" INTEGER NOT NULL,
    "status" "StatusSetoran" NOT NULL DEFAULT 'DIAJUKAN',
    "totalPoin" INTEGER NOT NULL DEFAULT 0,
    "fotoUrl" TEXT,
    "catatan" TEXT,
    "alasanTolak" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "verifiedAt" TIMESTAMP(3),

    CONSTRAINT "Setoran_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DetailSetoran" (
    "id" SERIAL NOT NULL,
    "setoranId" INTEGER NOT NULL,
    "kategoriId" INTEGER NOT NULL,
    "jumlah" DOUBLE PRECISION NOT NULL,
    "poin" INTEGER NOT NULL,

    CONSTRAINT "DetailSetoran_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StokGrup" (
    "id" SERIAL NOT NULL,
    "grupId" INTEGER NOT NULL,
    "kategoriId" INTEGER NOT NULL,
    "jumlah" DOUBLE PRECISION NOT NULL DEFAULT 0,

    CONSTRAINT "StokGrup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Merchandise" (
    "id" SERIAL NOT NULL,
    "nama" TEXT NOT NULL,
    "poinDibutuhkan" INTEGER NOT NULL,
    "stok" INTEGER NOT NULL DEFAULT 0,
    "gambarUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Merchandise_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Penukaran" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "status" "StatusPenukaran" NOT NULL DEFAULT 'DIAJUKAN',
    "totalPoin" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Penukaran_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DetailPenukaran" (
    "id" SERIAL NOT NULL,
    "penukaranId" INTEGER NOT NULL,
    "merchandiseId" INTEGER NOT NULL,
    "jumlah" INTEGER NOT NULL,
    "poin" INTEGER NOT NULL,

    CONSTRAINT "DetailPenukaran_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LogAktivitas" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "aksi" TEXT NOT NULL,
    "entitas" TEXT NOT NULL,
    "entitasId" INTEGER NOT NULL,
    "detail" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LogAktivitas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Grup_kodeUndangan_key" ON "Grup"("kodeUndangan");

-- CreateIndex
CREATE UNIQUE INDEX "GrupAnggota_userId_grupId_key" ON "GrupAnggota"("userId", "grupId");

-- CreateIndex
CREATE UNIQUE INDEX "StokGrup_grupId_kategoriId_key" ON "StokGrup"("grupId", "kategoriId");

-- AddForeignKey
ALTER TABLE "Grup" ADD CONSTRAINT "Grup_pembinaId_fkey" FOREIGN KEY ("pembinaId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GrupAnggota" ADD CONSTRAINT "GrupAnggota_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GrupAnggota" ADD CONSTRAINT "GrupAnggota_grupId_fkey" FOREIGN KEY ("grupId") REFERENCES "Grup"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Kategori" ADD CONSTRAINT "Kategori_pembinaId_fkey" FOREIGN KEY ("pembinaId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Setoran" ADD CONSTRAINT "Setoran_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Setoran" ADD CONSTRAINT "Setoran_grupId_fkey" FOREIGN KEY ("grupId") REFERENCES "Grup"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DetailSetoran" ADD CONSTRAINT "DetailSetoran_setoranId_fkey" FOREIGN KEY ("setoranId") REFERENCES "Setoran"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DetailSetoran" ADD CONSTRAINT "DetailSetoran_kategoriId_fkey" FOREIGN KEY ("kategoriId") REFERENCES "Kategori"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StokGrup" ADD CONSTRAINT "StokGrup_grupId_fkey" FOREIGN KEY ("grupId") REFERENCES "Grup"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StokGrup" ADD CONSTRAINT "StokGrup_kategoriId_fkey" FOREIGN KEY ("kategoriId") REFERENCES "Kategori"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Penukaran" ADD CONSTRAINT "Penukaran_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DetailPenukaran" ADD CONSTRAINT "DetailPenukaran_penukaranId_fkey" FOREIGN KEY ("penukaranId") REFERENCES "Penukaran"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DetailPenukaran" ADD CONSTRAINT "DetailPenukaran_merchandiseId_fkey" FOREIGN KEY ("merchandiseId") REFERENCES "Merchandise"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LogAktivitas" ADD CONSTRAINT "LogAktivitas_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


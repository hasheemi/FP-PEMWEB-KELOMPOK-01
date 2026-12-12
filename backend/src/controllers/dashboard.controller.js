import prisma from '../config/prisma.js';
import ApiError from '../utils/ApiError.js';
import { asyncHandler, countByStatus, groupByMonth, lastNMonths } from '../utils/helpers.js';

const STATUS_SETORAN = ['DIAJUKAN', 'DISETUJUI', 'DITOLAK', 'DIBATALKAN', 'SELESAI'];

// GET /dashboard/warga
export const warga = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const months = lastNMonths(6);

  const [user, perStatusRaw, totalKg, setoranBulanan, historiTerbaru] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, nama: true, poin: true, role: true },
    }),
    prisma.setoran.groupBy({ by: ['status'], where: { userId }, _count: { _all: true } }),
    prisma.detailSetoran.aggregate({
      where: {
        setoran: { userId, status: { in: ['DISETUJUI', 'SELESAI'] } },
        kategori: { satuan: 'KG' },
      },
      _sum: { jumlah: true },
    }),
    prisma.setoran.findMany({
      where: { userId, createdAt: { gte: months[0].start } },
      select: { createdAt: true, status: true, totalPoin: true },
    }),
    prisma.setoran.findMany({
      where: { userId },
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: {
        grup: { select: { id: true, nama: true } },
        detail: { include: { kategori: { select: { nama: true, satuan: true } } } },
      },
    }),
  ]);

  if (!user) throw ApiError.notFound('User tidak ditemukan');

  res.json({
    data: {
      poin: user.poin,
      totalKg: Number((totalKg._sum.jumlah ?? 0).toFixed(2)),
      perStatus: countByStatus(perStatusRaw, STATUS_SETORAN),
      grafik6Bulan: groupByMonth(setoranBulanan, months),
      historiTerbaru,
    },
  });
});

// GET /dashboard/pembina?grupId=
export const pembina = asyncHandler(async (req, res) => {
  const { grupId } = req.query;
  const months = lastNMonths(6);

  const grup = await prisma.grup.findMany({
    where: { pembinaId: req.user.id, ...(grupId ? { id: grupId } : {}) },
    select: { id: true, nama: true, kodeUndangan: true },
  });
  const grupIds = grup.map((g) => g.id);
  const setoranWhere = { grupId: { in: grupIds } };

  const [totalAnggota, perStatusRaw, totalSetoran, stokRaw, setoranBulanan] = await Promise.all([
    prisma.grupAnggota.count({ where: { grupId: { in: grupIds } } }),
    prisma.setoran.groupBy({ by: ['status'], where: setoranWhere, _count: { _all: true } }),
    prisma.setoran.count({ where: setoranWhere }),
    prisma.stokGrup.groupBy({
      by: ['kategoriId'],
      where: { grupId: { in: grupIds } },
      _sum: { jumlah: true },
    }),
    prisma.setoran.findMany({
      where: { ...setoranWhere, createdAt: { gte: months[0].start } },
      select: { createdAt: true, status: true, totalPoin: true },
    }),
  ]);

  const kategori = await prisma.kategori.findMany({
    where: { id: { in: stokRaw.map((s) => s.kategoriId) } },
    select: { id: true, nama: true, satuan: true },
  });
  const kategoriMap = new Map(kategori.map((k) => [k.id, k]));

  res.json({
    data: {
      grup,
      totalAnggota,
      totalSetoran,
      perStatus: countByStatus(perStatusRaw, STATUS_SETORAN),
      stokPerKategori: stokRaw.map((s) => ({
        kategoriId: s.kategoriId,
        nama: kategoriMap.get(s.kategoriId)?.nama ?? '-',
        satuan: kategoriMap.get(s.kategoriId)?.satuan ?? '-',
        jumlah: Number((s._sum.jumlah ?? 0).toFixed(2)),
      })),
      grafik: groupByMonth(setoranBulanan, months),
    },
  });
});

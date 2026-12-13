import prisma from '../config/prisma.js';
import ApiError from '../utils/ApiError.js';
import { asyncHandler, countByStatus, groupByMonth, lastNMonths } from '../utils/helpers.js';

const STATUS_SETORAN = ['DIAJUKAN', 'DISETUJUI', 'DITOLAK', 'DIBATALKAN', 'SELESAI'];
const STATUS_PENUKARAN = ['DIAJUKAN', 'DIPROSES', 'SELESAI', 'DITOLAK'];

// Status setoran yang poinnya sudah masuk ke saldo warga
const SETORAN_DIHITUNG = ['DISETUJUI', 'SELESAI'];

// GET /dashboard/warga
export const warga = asyncHandler(async (req, res) => {
    const userId = req.user.id;
    const months = lastNMonths(6);
    const monthStart = months[0].start;

    const [
        user,
        perStatusRaw,
        totalKg,
        totalSampahRaw,
        setoranBulanan,
        historiTerbaru,
        setoranSah,
        penukaranSah,
        penukaranAktifRaw,
        perStatusPenukaranRaw,
        penukaranTerbaru,
    ] = await Promise.all([
        // aggresgasi semua data yang diperlukan
        prisma.user.findUnique({
            where: { id: userId },
            select: { id: true, nama: true, poin: true, role: true },
        }),
        prisma.setoran.groupBy({ by: ['status'], where: { userId }, _count: { _all: true } }),
        // total kg dari setoran yang sudah di-ACC
        prisma.detailSetoran.aggregate({
            where: {
                setoran: { userId, status: { in: SETORAN_DIHITUNG } },
                kategori: { satuan: 'KG' },
            },
            _sum: { jumlah: true },
        }),
        // total item sampah (semua satuan) yang sudah di-ACC
        prisma.detailSetoran.aggregate({
            where: { setoran: { userId, status: { in: SETORAN_DIHITUNG } } },
            _sum: { jumlah: true },
        }),
        prisma.setoran.findMany({
            where: { userId, createdAt: { gte: monthStart } },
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
        // sumber kebenaran poin: setoran yang sudah disetujui
        prisma.setoran.aggregate({
            where: { userId, status: { in: SETORAN_DIHITUNG } },
            _sum: { totalPoin: true },
            _count: { _all: true },
        }),
        // poin yang sudah dipakai pada penukaran aktif/selesai
        prisma.penukaran.aggregate({
            where: { userId, status: { in: ['DIAJUKAN', 'DIPROSES', 'SELESAI'] } },
            _sum: { totalPoin: true },
            _count: { _all: true },
        }),
        prisma.penukaran.aggregate({
            where: { userId, status: { in: ['DIAJUKAN', 'DIPROSES'] } },
            _sum: { totalPoin: true },
            _count: { _all: true },
        }),
        prisma.penukaran.groupBy({ by: ['status'], where: { userId }, _count: { _all: true } }),
        prisma.penukaran.findMany({
            where: { userId },
            take: 5,
            orderBy: { createdAt: 'desc' },
            include: {
                detail: {
                    include: { merchandise: { select: { id: true, nama: true, gambarUrl: true } } },
                },
            },
        }),
    ]);

    if (!user) throw ApiError.notFound('User tidak ditemukan');

    const poinMasuk = setoranSah._sum.totalPoin ?? 0;
    const poinDipakai = penukaranSah._sum.totalPoin ?? 0;
    // Dihitung ulang dari transaksi, bukan dari kolom User.poin yang bisa drift
    const poinSaldo = Math.max(0, poinMasuk - poinDipakai);

    // Sinkronkan bila kolom tersimpan menyimpang (mis. data seed/manual)
    if (user.poin !== poinSaldo) {
        await prisma.user.update({ where: { id: userId }, data: { poin: poinSaldo } });
    }

    // kembalikan json
    res.json({
        data: {
            poin: poinSaldo,
            poinMasuk,
            poinDipakai,
            totalKg: Number((totalKg._sum.jumlah ?? 0).toFixed(2)),
            totalSampah: Number((totalSampahRaw._sum.jumlah ?? 0).toFixed(2)),
            totalSetoranDisetujui: setoranSah._count._all,
            totalPenukaran: penukaranSah._count._all,
            penukaranAktif: {
                jumlah: penukaranAktifRaw._count._all,
                totalPoin: penukaranAktifRaw._sum.totalPoin ?? 0,
            },
            perStatus: countByStatus(perStatusRaw, STATUS_SETORAN),
            perStatusPenukaran: countByStatus(perStatusPenukaranRaw, STATUS_PENUKARAN),
            grafik6Bulan: groupByMonth(setoranBulanan, months),
            historiTerbaru,
            penukaranTerbaru,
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
    const grupIds = grup.map(g => g.id);
    const setoranWhere = { grupId: { in: grupIds } };

    // query untuk grup jumlah , setoran dll
    const [totalAnggota, perStatusRaw, totalSetoran, stokRaw, setoranBulanan, penukaranAktif] =
        await Promise.all([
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
            prisma.penukaran.count({ where: { status: { in: ['DIAJUKAN', 'DIPROSES'] } } }),
        ]);

    const kategori = await prisma.kategori.findMany({
        where: { id: { in: stokRaw.map(s => s.kategoriId) } },
        select: { id: true, nama: true, satuan: true },
    });
    const kategoriMap = new Map(kategori.map(k => [k.id, k]));

    // kembalikan json
    res.json({
        data: {
            grup,
            totalAnggota,
            totalSetoran,
            penukaranAktif,
            perStatus: countByStatus(perStatusRaw, STATUS_SETORAN),
            stokPerKategori: stokRaw.map(s => ({
                kategoriId: s.kategoriId,
                nama: kategoriMap.get(s.kategoriId)?.nama ?? '-',
                satuan: kategoriMap.get(s.kategoriId)?.satuan ?? '-',
                jumlah: Number((s._sum.jumlah ?? 0).toFixed(2)),
            })),
            grafik: groupByMonth(setoranBulanan, months),
        },
    });
});

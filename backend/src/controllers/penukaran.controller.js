import prisma from '../config/prisma.js';
import ApiError from '../utils/ApiError.js';
import { asyncHandler, paginated, parseId, parsePagination } from '../utils/helpers.js';

const include = {
    user: { select: { id: true, nama: true, email: true } },
    detail: { include: { merchandise: { select: { id: true, nama: true, gambarUrl: true } } } },
};

const TRANSISI = {
    DIAJUKAN: ['DIPROSES', 'DITOLAK'],
    DIPROSES: ['SELESAI', 'DITOLAK'],
    SELESAI: [],
    DITOLAK: [],
};

const assertTransisi = (from, to) => {
    if (!TRANSISI[from]?.includes(to)) {
        throw ApiError.conflict(`Status penukaran ${from} tidak bisa diubah ke ${to}`);
    }
};

// POST /penukaran (WARGA) - potong poin & stok langsung, refund saat ditolak
// penukaran merch
export const create = asyncHandler(async (req, res) => {
    const { detail } = req.body;
    const merchandiseIds = detail.map(d => d.merchandiseId);

    const penukaran = await prisma.$transaction(async tx => {
        const user = await tx.user.findUnique({
            where: { id: req.user.id },
            select: { poin: true },
        });
        if (!user) throw ApiError.notFound('User tidak ditemukan');

        const items = await tx.merchandise.findMany({
            where: { id: { in: merchandiseIds }, isActive: true },
        });
        if (items.length !== merchandiseIds.length) {
            throw ApiError.badRequest('Ada merchandise yang tidak ditemukan atau tidak aktif');
        }

        const itemMap = new Map(items.map(m => [m.id, m]));
        let totalPoin = 0;
        for (const d of detail) {
            const m = itemMap.get(d.merchandiseId);
            if (m.stok < d.jumlah) throw ApiError.conflict(`Stok ${m.nama} tidak cukup`);
            totalPoin += m.poinDibutuhkan * d.jumlah;
        }
        if (user.poin < totalPoin) throw ApiError.conflict('Poin tidak cukup');

        // updateMany bersyarat: aman dari race condition
        const poinUpdate = await tx.user.updateMany({
            where: { id: req.user.id, poin: { gte: totalPoin } },
            data: { poin: { decrement: totalPoin } },
        });
        if (poinUpdate.count === 0) throw ApiError.conflict('Poin tidak cukup');

        for (const d of detail) {
            const stokUpdate = await tx.merchandise.updateMany({
                where: { id: d.merchandiseId, stok: { gte: d.jumlah } },
                data: { stok: { decrement: d.jumlah } },
            });
            if (stokUpdate.count === 0) throw ApiError.conflict('Stok tidak cukup');
        }

        const created = await tx.penukaran.create({
            data: {
                userId: req.user.id,
                totalPoin,
                status: 'DIAJUKAN',
                detail: {
                    create: detail.map(d => ({
                        merchandiseId: d.merchandiseId,
                        jumlah: d.jumlah,
                        poin: itemMap.get(d.merchandiseId).poinDibutuhkan * d.jumlah,
                    })),
                },
            },
            include,
        });

        await tx.logAktivitas.create({
            data: {
                userId: req.user.id,
                aksi: 'AJUKAN_PENUKARAN',
                entitas: 'Penukaran',
                entitasId: created.id,
                detail: { totalPoin },
            },
        });

        return created;
    });

    res.status(201).json({ data: penukaran });
});

// GET /penukaran
// get semua merch yang ada
// ?status=DIPROSES,SELESAI -> dukung banyak status sekaligus (dipisah koma)
export const list = asyncHandler(async (req, res) => {
    const { status, search } = req.query;
    const pagination = parsePagination(req.query);

    const statuses = status
        ? String(status)
              .split(',')
              .map(s => s.trim().toUpperCase())
              .filter(Boolean)
        : [];
    const statusFilter =
        statuses.length === 1
            ? { status: statuses[0] }
            : statuses.length > 1
              ? { status: { in: statuses } }
              : {};

    const where = {
        ...(req.user.role === 'WARGA' ? { userId: req.user.id } : {}),
        ...statusFilter,
        ...(search ? { user: { nama: { contains: search, mode: 'insensitive' } } } : {}),
    };

    const [total, rows] = await Promise.all([
        prisma.penukaran.count({ where }),
        prisma.penukaran.findMany({
            where,
            skip: pagination.skip,
            take: pagination.limit,
            orderBy: { createdAt: 'desc' },
            include,
        }),
    ]);

    res.json(paginated(rows, total, pagination));
});

// GET /penukaran/:id
// liat penukaran atau detail nya untukwarga
export const detail = asyncHandler(async (req, res) => {
    const id = parseId(req.params.id, 'penukaranId');

    const penukaran = await prisma.penukaran.findUnique({ where: { id }, include });
    if (!penukaran) throw ApiError.notFound('Penukaran tidak ditemukan');
    if (req.user.role === 'WARGA' && penukaran.userId !== req.user.id) {
        throw ApiError.forbidden('Tidak berhak melihat penukaran ini');
    }

    res.json({ data: penukaran });
});

// PATCH /penukaran/:id/proses (PEMBINA)
/// proses perubahan status penukaran
export const proses = asyncHandler(async (req, res) => {
    const id = parseId(req.params.id, 'penukaranId');

    const result = await prisma.$transaction(async tx => {
        const penukaran = await tx.penukaran.findUnique({ where: { id } });
        if (!penukaran) throw ApiError.notFound('Penukaran tidak ditemukan');
        assertTransisi(penukaran.status, 'DIPROSES');

        const updated = await tx.penukaran.updateMany({
            where: { id, status: 'DIAJUKAN' },
            data: { status: 'DIPROSES' },
        });
        if (updated.count === 0) throw ApiError.conflict('Penukaran sudah diproses');

        await tx.logAktivitas.create({
            data: {
                userId: req.user.id,
                aksi: 'PROSES_PENUKARAN',
                entitas: 'Penukaran',
                entitasId: id,
            },
        });

        return { penukaranId: id };
    });

    res.json({ data: result, message: 'Penukaran diproses' });
});

// PATCH /penukaran/:id/selesai (PEMBINA)
// acc penukaran
export const selesai = asyncHandler(async (req, res) => {
    const id = parseId(req.params.id, 'penukaranId');

    const result = await prisma.$transaction(async tx => {
        const penukaran = await tx.penukaran.findUnique({ where: { id } });
        if (!penukaran) throw ApiError.notFound('Penukaran tidak ditemukan');
        assertTransisi(penukaran.status, 'SELESAI');

        const updated = await tx.penukaran.updateMany({
            where: { id, status: 'DIPROSES' },
            data: { status: 'SELESAI' },
        });
        if (updated.count === 0) throw ApiError.conflict('Penukaran sudah diproses');

        await tx.logAktivitas.create({
            data: {
                userId: req.user.id,
                aksi: 'SELESAIKAN_PENUKARAN',
                entitas: 'Penukaran',
                entitasId: id,
            },
        });

        return { penukaranId: id };
    });

    res.json({ data: result, message: 'Penukaran selesai' });
});

// PATCH /penukaran/:id/tolak (PEMBINA) - refund poin + stok
// tolak penukaran
export const tolak = asyncHandler(async (req, res) => {
    const id = parseId(req.params.id, 'penukaranId');

    const result = await prisma.$transaction(async tx => {
        const penukaran = await tx.penukaran.findUnique({
            where: { id },
            include: { detail: true },
        });
        if (!penukaran) throw ApiError.notFound('Penukaran tidak ditemukan');
        assertTransisi(penukaran.status, 'DITOLAK');

        const updated = await tx.penukaran.updateMany({
            where: { id, status: { in: ['DIAJUKAN', 'DIPROSES'] } },
            data: { status: 'DITOLAK' },
        });
        if (updated.count === 0) throw ApiError.conflict('Penukaran sudah diproses');

        // Saldo poin dihitung ulang dari transaksi setelah refund
        const [masuk, dipakai] = await Promise.all([
            tx.setoran.aggregate({
                where: { userId: penukaran.userId, status: { in: ['DISETUJUI', 'SELESAI'] } },
                _sum: { totalPoin: true },
            }),
            tx.penukaran.aggregate({
                where: {
                    userId: penukaran.userId,
                    status: { in: ['DIAJUKAN', 'DIPROSES', 'SELESAI'] },
                },
                _sum: { totalPoin: true },
            }),
        ]);
        const saldoBaru = Math.max(0, (masuk._sum.totalPoin ?? 0) - (dipakai._sum.totalPoin ?? 0));
        await tx.user.update({
            where: { id: penukaran.userId },
            data: { poin: saldoBaru },
        });
        for (const d of penukaran.detail) {
            await tx.merchandise.update({
                where: { id: d.merchandiseId },
                data: { stok: { increment: d.jumlah } },
            });
        }

        await tx.logAktivitas.create({
            data: {
                userId: req.user.id,
                aksi: 'TOLAK_PENUKARAN',
                entitas: 'Penukaran',
                entitasId: id,
                detail: { refundPoin: penukaran.totalPoin },
            },
        });

        return { penukaranId: id, refundPoin: penukaran.totalPoin };
    });

    res.json({ data: result, message: 'Penukaran ditolak, poin & stok dikembalikan' });
});

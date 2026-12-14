import prisma from '../config/prisma.js';
import { MAX_FOTO_BYTES } from '../config/env.js';
import ApiError from '../utils/ApiError.js';
import { uploadImage } from '../middlewares/upload.js';
import { asyncHandler, paginated, parseId, parsePagination } from '../utils/helpers.js';

const include = {
    user: { select: { id: true, nama: true, email: true } },
    grup: { select: { id: true, nama: true, pembinaId: true } },
    detail: { include: { kategori: { select: { id: true, nama: true, satuan: true } } } },
};

const TRANSISI = {
    DIAJUKAN: ['DISETUJUI', 'DITOLAK', 'DIBATALKAN'],
    DISETUJUI: ['SELESAI'],
    DITOLAK: [],
    DIBATALKAN: [],
    SELESAI: [],
};

const assertTransisi = (from, to) => {
    if (!TRANSISI[from]?.includes(to)) {
        throw ApiError.conflict(`Status setoran ${from} tidak bisa diubah ke ${to}`);
    }
};

// Ambil setoran + pastikan user adalah pembina grupnya
const findForPembina = (tx, id, pembinaId) =>
    tx.setoran
        .findUnique({
            where: { id },
            include: { detail: true, grup: { select: { pembinaId: true } } },
        })
        .then(setoran => {
            if (!setoran) throw ApiError.notFound('Setoran tidak ditemukan');
            if (setoran.grup.pembinaId !== pembinaId)
                throw ApiError.forbidden('Bukan pembina grup ini');
            return setoran;
        });

const transition = (tx, id, fromStatus, toStatus, extraData = {}) =>
    tx.setoran.updateMany({
        where: { id, status: fromStatus },
        data: { status: toStatus, ...extraData },
    });

// POST /setoran (WARGA, multipart)
// warga buat setoran
export const create = asyncHandler(async (req, res) => {
    const { grupId, catatan, detail } = req.body;

    const grup = await prisma.grup.findUnique({ where: { id: grupId }, select: { id: true } });
    if (!grup) throw ApiError.notFound('Grup tidak ditemukan');

    const anggota = await prisma.grupAnggota.findUnique({
        where: { userId_grupId: { userId: req.user.id, grupId } },
        select: { id: true },
    });
    if (!anggota) throw ApiError.forbidden('Anda belum bergabung di grup ini');

    const kategoriIds = detail.map(d => d.kategoriId);
    const kategoriList = await prisma.kategori.findMany({
        where: { id: { in: kategoriIds }, isActive: true },
        select: { id: true, poinPerSatuan: true },
    });
    if (kategoriList.length !== kategoriIds.length) {
        throw ApiError.badRequest('Ada kategori yang tidak ditemukan atau tidak aktif');
    }

    const poinMap = new Map(kategoriList.map(k => [k.id, k.poinPerSatuan]));
    const detailData = detail.map(d => ({
        kategoriId: d.kategoriId,
        jumlah: d.jumlah,
        poin: Math.round(poinMap.get(d.kategoriId) * d.jumlah),
    }));
    const totalPoin = detailData.reduce((sum, d) => sum + d.poin, 0);
    // foto bukti -> Neon Object Storage (maks 2MB)
    const foto = req.file
        ? await uploadImage({
              buffer: req.file.buffer,
              mimetype: req.file.mimetype,
              prefix: 'setoran',
              maxBytes: MAX_FOTO_BYTES,
          })
        : null;
    const fotoUrl = foto?.url ?? null;

    const setoran = await prisma.$transaction(async tx => {
        const created = await tx.setoran.create({
            data: {
                userId: req.user.id,
                grupId,
                catatan,
                fotoUrl,
                totalPoin,
                status: 'DIAJUKAN',
                detail: { create: detailData },
            },
            include,
        });
        await tx.logAktivitas.create({
            data: {
                userId: req.user.id,
                aksi: 'AJUKAN_SETORAN',
                entitas: 'Setoran',
                entitasId: created.id,
                detail: { totalPoin },
            },
        });
        return created;
    });

    res.status(201).json({ data: setoran });
});

// GET /setoran
// warga get semua setoran
export const list = asyncHandler(async (req, res) => {
    const { status, grupId, search, sortBy = 'createdAt', sortOrder = 'desc' } = req.query;
    const pagination = parsePagination(req.query);

    const orderBy = ['createdAt', 'totalPoin', 'status'].includes(sortBy)
        ? { [sortBy]: sortOrder === 'asc' ? 'asc' : 'desc' }
        : { createdAt: 'desc' };

    const where = {
        ...(req.user.role === 'WARGA'
            ? { userId: req.user.id }
            : { grup: { pembinaId: req.user.id } }),
        ...(status ? { status } : {}),
        ...(grupId ? { grupId: Number(grupId) } : {}),
        ...(search
            ? {
                  OR: [
                      { catatan: { contains: search, mode: 'insensitive' } },
                      { user: { nama: { contains: search, mode: 'insensitive' } } },
                  ],
              }
            : {}),
    };

    const [total, rows] = await Promise.all([
        prisma.setoran.count({ where }),
        prisma.setoran.findMany({
            where,
            skip: pagination.skip,
            take: pagination.limit,
            orderBy,
            include,
        }),
    ]);

    res.json(paginated(rows, total, pagination));
});

// GET /setoran/:id
// detail setoran
export const detail = asyncHandler(async (req, res) => {
    const id = parseId(req.params.id, 'setoranId');

    const setoran = await prisma.setoran.findUnique({ where: { id }, include });
    if (!setoran) throw ApiError.notFound('Setoran tidak ditemukan');

    const isOwner = setoran.userId === req.user.id;
    const isPembina = setoran.grup.pembinaId === req.user.id;
    if (!isOwner && !isPembina) throw ApiError.forbidden('Tidak berhak melihat setoran ini');

    res.json({ data: setoran });
});

// PATCH /setoran/:id/acc (PEMBINA)
// ubah ke acc setoran
export const acc = asyncHandler(async (req, res) => {
    const setoranId = parseId(req.params.id, 'setoranId');

    const result = await prisma.$transaction(async tx => {
        const setoran = await findForPembina(tx, setoranId, req.user.id);
        assertTransisi(setoran.status, 'DISETUJUI');

        const updated = await transition(tx, setoranId, 'DIAJUKAN', 'DISETUJUI', {
            verifiedAt: new Date(),
            alasanTolak: null,
        });
        if (updated.count === 0) throw ApiError.conflict('Setoran sudah diproses');

        // stok per kategori
        for (const d of setoran.detail) {
            await tx.stokGrup.upsert({
                where: { grupId_kategoriId: { grupId: setoran.grupId, kategoriId: d.kategoriId } },
                update: { jumlah: { increment: d.jumlah } },
                create: { grupId: setoran.grupId, kategoriId: d.kategoriId, jumlah: d.jumlah },
            });
        }

        // Saldo poin dihitung ulang dari transaksi (poin masuk - poin dipakai),
        // supaya tidak pernah drift akibat double-ACC atau data seed manual.
        const [masuk, dipakai] = await Promise.all([
            tx.setoran.aggregate({
                where: { userId: setoran.userId, status: { in: ['DISETUJUI', 'SELESAI'] } },
                _sum: { totalPoin: true },
            }),
            tx.penukaran.aggregate({
                where: {
                    userId: setoran.userId,
                    status: { in: ['DIAJUKAN', 'DIPROSES', 'SELESAI'] },
                },
                _sum: { totalPoin: true },
            }),
        ]);
        const saldoBaru = Math.max(0, (masuk._sum.totalPoin ?? 0) - (dipakai._sum.totalPoin ?? 0));
        await tx.user.update({
            where: { id: setoran.userId },
            data: { poin: saldoBaru },
        });
        await tx.logAktivitas.create({
            data: {
                userId: req.user.id,
                aksi: 'ACC_SETORAN',
                entitas: 'Setoran',
                entitasId: setoranId,
                detail: { totalPoin: setoran.totalPoin, userId: setoran.userId },
            },
        });

        return { setoranId, totalPoin: setoran.totalPoin };
    });

    res.json({ data: result, message: 'Setoran disetujui' });
});

// PATCH /setoran/:id/tolak (PEMBINA)
// tolak setoran pembina
export const tolak = asyncHandler(async (req, res) => {
    const setoranId = parseId(req.params.id, 'setoranId');

    const result = await prisma.$transaction(async tx => {
        const setoran = await findForPembina(tx, setoranId, req.user.id);
        assertTransisi(setoran.status, 'DITOLAK');

        const updated = await transition(tx, setoranId, 'DIAJUKAN', 'DITOLAK', {
            alasanTolak: req.body.alasan,
            verifiedAt: new Date(),
        });
        if (updated.count === 0) throw ApiError.conflict('Setoran sudah diproses');

        await tx.logAktivitas.create({
            data: {
                userId: req.user.id,
                aksi: 'TOLAK_SETORAN',
                entitas: 'Setoran',
                entitasId: setoranId,
                detail: { alasan: req.body.alasan },
            },
        });

        return { setoranId };
    });

    res.json({ data: result, message: 'Setoran ditolak' });
});

// PATCH /setoran/:id/selesai (PEMBINA)
// . selesai setoran
export const selesai = asyncHandler(async (req, res) => {
    const setoranId = parseId(req.params.id, 'setoranId');

    const result = await prisma.$transaction(async tx => {
        const setoran = await findForPembina(tx, setoranId, req.user.id);
        assertTransisi(setoran.status, 'SELESAI');

        const updated = await transition(tx, setoranId, 'DISETUJUI', 'SELESAI');
        if (updated.count === 0) throw ApiError.conflict('Setoran sudah diproses');

        await tx.logAktivitas.create({
            data: {
                userId: req.user.id,
                aksi: 'SELESAIKAN_SETORAN',
                entitas: 'Setoran',
                entitasId: setoranId,
            },
        });

        return { setoranId };
    });

    res.json({ data: result, message: 'Setoran diselesaikan' });
});

// PATCH /setoran/:id/batal (WARGA)
// warga batalkan setoran
export const batal = asyncHandler(async (req, res) => {
    const setoranId = parseId(req.params.id, 'setoranId');

    const result = await prisma.$transaction(async tx => {
        const setoran = await tx.setoran.findUnique({ where: { id: setoranId } });
        if (!setoran) throw ApiError.notFound('Setoran tidak ditemukan');
        if (setoran.userId !== req.user.id) throw ApiError.forbidden('Bukan setoran milik Anda');
        assertTransisi(setoran.status, 'DIBATALKAN');

        const updated = await tx.setoran.updateMany({
            where: { id: setoranId, status: 'DIAJUKAN', userId: req.user.id },
            data: { status: 'DIBATALKAN' },
        });
        if (updated.count === 0) throw ApiError.conflict('Setoran sudah diproses');

        await tx.logAktivitas.create({
            data: {
                userId: req.user.id,
                aksi: 'BATALKAN_SETORAN',
                entitas: 'Setoran',
                entitasId: setoranId,
            },
        });

        return { setoranId };
    });

    res.json({ data: result, message: 'Setoran dibatalkan' });
});

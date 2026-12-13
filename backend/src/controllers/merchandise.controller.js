import prisma from '../config/prisma.js';
import ApiError from '../utils/ApiError.js';
import { asyncHandler, paginated, parseId, parsePagination } from '../utils/helpers.js';

const assertExists = async id => {
    const found = await prisma.merchandise.findUnique({ where: { id }, select: { id: true } });
    if (!found) throw ApiError.notFound('Merchandise tidak ditemukan');
};

// GET /merchandise
// get merch untuk warga
export const list = asyncHandler(async (req, res) => {
    const { search, isActive } = req.query;
    const pagination = parsePagination(req.query);

    const where = {
        ...(search ? { nama: { contains: search, mode: 'insensitive' } } : {}),
        ...(isActive === 'true'
            ? { isActive: true }
            : isActive === 'false'
              ? { isActive: false }
              : {}),
    };

    const [total, rows] = await Promise.all([
        prisma.merchandise.count({ where }),
        prisma.merchandise.findMany({
            where,
            skip: pagination.skip,
            take: pagination.limit,
            orderBy: { poinDibutuhkan: 'asc' },
        }),
    ]);

    res.json(paginated(rows, total, pagination));
});

// POST /merchandise untuk pembina
// buat merch baru
export const create = asyncHandler(async (req, res) => {
    const merchandise = await prisma.$transaction(async tx => {
        const created = await tx.merchandise.create({ data: req.body });
        await tx.logAktivitas.create({
            data: {
                userId: req.user.id,
                aksi: 'BUAT_MERCHANDISE',
                entitas: 'Merchandise',
                entitasId: created.id,
                detail: { nama: created.nama },
            },
        });
        return created;
    });

    res.status(201).json({ data: merchandise });
});

// PUT /merchandise/:id
// edit merch untuk pembina
export const update = asyncHandler(async (req, res) => {
    const id = parseId(req.params.id, 'merchandiseId');
    await assertExists(id);

    const merchandise = await prisma.$transaction(async tx => {
        const updated = await tx.merchandise.update({ where: { id }, data: req.body });
        await tx.logAktivitas.create({
            data: {
                userId: req.user.id,
                aksi: 'UBAH_MERCHANDISE',
                entitas: 'Merchandise',
                entitasId: id,
                detail: req.body,
            },
        });
        return updated;
    });

    res.json({ data: merchandise });
});

// DELETE /merchandise/:id
// hapus merch
// soft delete
export const remove = asyncHandler(async (req, res) => {
    const id = parseId(req.params.id, 'merchandiseId');
    await assertExists(id);

    const merchandise = await prisma.$transaction(async tx => {
        const updated = await tx.merchandise.update({ where: { id }, data: { isActive: false } });
        await tx.logAktivitas.create({
            data: {
                userId: req.user.id,
                aksi: 'NONAKTIFKAN_MERCHANDISE',
                entitas: 'Merchandise',
                entitasId: id,
            },
        });
        return updated;
    });

    res.json({ data: merchandise, message: 'Merchandise dinonaktifkan (soft delete)' });
});

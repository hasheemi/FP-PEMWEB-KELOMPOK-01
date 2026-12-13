import prisma from '../config/prisma.js';
import ApiError from '../utils/ApiError.js';
import { asyncHandler, paginated, parseId, parsePagination } from '../utils/helpers.js';

const findOwned = async (id, pembinaId) => {
    const kategori = await prisma.kategori.findUnique({ where: { id } });
    if (!kategori) throw ApiError.notFound('Kategori tidak ditemukan');
    if (kategori.pembinaId !== pembinaId) throw ApiError.forbidden('Bukan kategori milik Anda');
    return kategori;
};

// GET /kategori
// get kategori sampah yang diterima per grup
export const list = asyncHandler(async (req, res) => {
    const { search, isActive } = req.query;
    const pagination = parsePagination(req.query);

    const where = {
        ...(req.user.role === 'PEMBINA' ? { pembinaId: req.user.id } : {}),
        ...(search ? { nama: { contains: search, mode: 'insensitive' } } : {}),
        ...(isActive === 'true'
            ? { isActive: true }
            : isActive === 'false'
              ? { isActive: false }
              : {}),
    };

    const [total, rows] = await Promise.all([
        prisma.kategori.count({ where }),
        prisma.kategori.findMany({
            where,
            skip: pagination.skip,
            take: pagination.limit,
            orderBy: { nama: 'asc' },
        }),
    ]);

    res.json(paginated(rows, total, pagination));
});

// POST /kategori
// post pembuatan kategori
export const create = asyncHandler(async (req, res) => {
    const kategori = await prisma.$transaction(async tx => {
        const created = await tx.kategori.create({ data: { ...req.body, pembinaId: req.user.id } });
        await tx.logAktivitas.create({
            data: {
                userId: req.user.id,
                aksi: 'BUAT_KATEGORI',
                entitas: 'Kategori',
                entitasId: created.id,
                detail: { nama: created.nama },
            },
        });
        return created;
    });

    res.status(201).json({ data: kategori });
});

// PUT /kategori/:id
// edit kategori
export const update = asyncHandler(async (req, res) => {
    const id = parseId(req.params.id, 'kategoriId');
    await findOwned(id, req.user.id);

    const kategori = await prisma.$transaction(async tx => {
        const updated = await tx.kategori.update({ where: { id }, data: req.body });
        await tx.logAktivitas.create({
            data: {
                userId: req.user.id,
                aksi: 'UBAH_KATEGORI',
                entitas: 'Kategori',
                entitasId: id,
                detail: req.body,
            },
        });
        return updated;
    });

    res.json({ data: kategori });
});

// DELETE /kategori/:id
// delete kategori untuk pembina
// soft delete
export const remove = asyncHandler(async (req, res) => {
    const id = parseId(req.params.id, 'kategoriId');
    await findOwned(id, req.user.id);

    const kategori = await prisma.$transaction(async tx => {
        const updated = await tx.kategori.update({ where: { id }, data: { isActive: false } });
        await tx.logAktivitas.create({
            data: {
                userId: req.user.id,
                aksi: 'NONAKTIFKAN_KATEGORI',
                entitas: 'Kategori',
                entitasId: id,
            },
        });
        return updated;
    });

    res.json({ data: kategori, message: 'Kategori dinonaktifkan (soft delete)' });
});

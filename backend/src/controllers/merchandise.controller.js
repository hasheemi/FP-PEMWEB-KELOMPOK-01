import prisma from '../config/prisma.js';
import { MAX_GAMBAR_BYTES } from '../config/env.js';
import { deleteImage, keyFromUrl, uploadImage } from '../middlewares/upload.js';
import ApiError from '../utils/ApiError.js';
import { asyncHandler, paginated, parseId, parsePagination } from '../utils/helpers.js';

const assertExists = async id => {
    const found = await prisma.merchandise.findUnique({ where: { id }, select: { id: true } });
    if (!found) throw ApiError.notFound('Merchandise tidak ditemukan');
};

// Jika ada file gambar, unggah ke storage dan pakai URL-nya.
// Jika tidak, hormati gambarUrl dari body.
const resolveGambar = async (req, currentUrl = null) => {
    if (!req.file) return { gambarUrl: req.body.gambarUrl ?? currentUrl };

    const gambar = await uploadImage({
        buffer: req.file.buffer,
        mimetype: req.file.mimetype,
        prefix: 'merchandise',
        maxBytes: MAX_GAMBAR_BYTES,
    });

    // Bersihkan gambar lama bila diganti
    const oldKey = keyFromUrl(currentUrl);
    if (oldKey && oldKey !== gambar.key) await deleteImage(oldKey);

    return { gambarUrl: gambar.url };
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
// buat merch baru (boleh multipart dengan field `gambar`, maks 5MB)
export const create = asyncHandler(async (req, res) => {
    const { gambarUrl } = await resolveGambar(req);

    const merchandise = await prisma.$transaction(async tx => {
        const created = await tx.merchandise.create({
            data: { ...req.body, gambarUrl: gambarUrl ?? undefined },
        });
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
    const existing = await prisma.merchandise.findUnique({
        where: { id },
        select: { id: true, gambarUrl: true },
    });
    if (!existing) throw ApiError.notFound('Merchandise tidak ditemukan');

    const { gambarUrl } = await resolveGambar(req, existing.gambarUrl);

    const merchandise = await prisma.$transaction(async tx => {
        const updated = await tx.merchandise.update({
            where: { id },
            data: { ...req.body, gambarUrl },
        });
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
// hapus merch (soft delete)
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

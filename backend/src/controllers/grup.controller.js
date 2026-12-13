import prisma from '../config/prisma.js';
import ApiError from '../utils/ApiError.js';
import {
    asyncHandler,
    paginated,
    parseId,
    parsePagination,
    uniqueKodeUndangan,
} from '../utils/helpers.js';

const userSelect = {
    id: true,
    nama: true,
    email: true,
    noHp: true,
    role: true,
    poin: true,
    createdAt: true,
};

// POST /grup untuk pembina
// buat grup
export const create = asyncHandler(async (req, res) => {
    const grup = await prisma.$transaction(async tx => {
        const kodeUndangan = await uniqueKodeUndangan(tx);
        const created = await tx.grup.create({
            data: { ...req.body, kodeUndangan, pembinaId: req.user.id },
        });
        await tx.logAktivitas.create({
            data: {
                userId: req.user.id,
                aksi: 'BUAT_GRUP',
                entitas: 'Grup',
                entitasId: created.id,
                detail: { kodeUndangan },
            },
        });
        return created;
    });

    res.status(201).json({ data: grup });
});

// GET /grup
// get metadata
export const list = asyncHandler(async (req, res) => {
    const where =
        req.user.role === 'PEMBINA'
            ? { pembinaId: req.user.id }
            : { anggota: { some: { userId: req.user.id } } };

    const grup = await prisma.grup.findMany({
        where,
        orderBy: { nama: 'asc' },
        include: { _count: { select: { anggota: true } } },
    });

    res.json({ data: grup });
});

// POST /grup/join
// mekanisme join grup
export const join = asyncHandler(async (req, res) => {
    const grup = await prisma.grup.findUnique({ where: { kodeUndangan: req.body.kodeUndangan } });
    if (!grup) throw ApiError.notFound('Kode undangan tidak valid');

    const existing = await prisma.grupAnggota.findUnique({
        where: { userId_grupId: { userId: req.user.id, grupId: grup.id } },
        select: { id: true },
    });
    if (existing) throw ApiError.conflict('Anda sudah bergabung di grup ini');

    await prisma.$transaction([
        prisma.grupAnggota.create({ data: { userId: req.user.id, grupId: grup.id } }),
        prisma.logAktivitas.create({
            data: { userId: req.user.id, aksi: 'JOIN_GRUP', entitas: 'Grup', entitasId: grup.id },
        }),
    ]);

    res.status(201).json({ data: grup });
});

// GET /grup/:id
// get metadata grup
export const detail = asyncHandler(async (req, res) => {
    const id = parseId(req.params.id, 'grupId');

    const grup = await prisma.grup.findUnique({
        where: { id },
        include: {
            pembina: { select: { id: true, nama: true } },
            anggota: {
                select: { joinedAt: true, user: { select: userSelect } },
                orderBy: { joinedAt: 'asc' },
            },
        },
    });
    if (!grup) throw ApiError.notFound('Grup tidak ditemukan');

    res.json({ data: grup });
});

// GET /grup/:id/anggota
// cek anggota grup
export const anggota = asyncHandler(async (req, res) => {
    const grupId = parseId(req.params.id, 'grupId');
    const { search } = req.query;
    const pagination = parsePagination(req.query);

    const grup = await prisma.grup.findUnique({ where: { id: grupId }, select: { id: true } });
    if (!grup) throw ApiError.notFound('Grup tidak ditemukan');

    const where = {
        grupId,
        ...(search
            ? {
                  user: {
                      OR: [
                          { nama: { contains: search, mode: 'insensitive' } },
                          { email: { contains: search, mode: 'insensitive' } },
                      ],
                  },
              }
            : {}),
    };

    const [total, rows] = await Promise.all([
        prisma.grupAnggota.count({ where }),
        prisma.grupAnggota.findMany({
            where,
            skip: pagination.skip,
            take: pagination.limit,
            orderBy: { joinedAt: 'desc' },
            select: { id: true, joinedAt: true, user: { select: userSelect } },
        }),
    ]);

    res.json(paginated(rows, total, pagination));
});

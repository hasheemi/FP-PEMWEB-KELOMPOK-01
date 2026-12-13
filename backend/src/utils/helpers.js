import crypto from 'node:crypto';
import ApiError from './ApiError.js';

// helper function

export const asyncHandler = fn => (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
};

export const parseId = (raw, label = 'id') => {
    const id = Number(raw);
    if (!Number.isInteger(id) || id <= 0) throw ApiError.badRequest(`${label} tidak valid`);
    return id;
};

export const parsePagination = query => {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
    return { page, limit, skip: (page - 1) * limit };
};

export const paginated = (data, total, { page, limit }) => ({
    data,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
});

// kode undangan make
export const generateKodeUndangan = (length = 6) => {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    return Array.from(crypto.randomBytes(length))
        .map(byte => alphabet[byte % alphabet.length])
        .join('');
};

export const uniqueKodeUndangan = async tx => {
    for (let i = 0; i < 5; i += 1) {
        const kode = generateKodeUndangan();
        const exists = await tx.grup.findUnique({
            where: { kodeUndangan: kode },
            select: { id: true },
        });
        if (!exists) return kode;
    }
    throw new ApiError(500, 'Gagal membuat kode undangan unik');
};

// 6 bulan terakhir: [{ key: '2026-07', start: Date }]
export const lastNMonths = n => {
    const now = new Date();
    return Array.from({ length: n }, (_, i) => {
        const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (n - 1 - i), 1));
        return { key: d.toISOString().slice(0, 7), start: d };
    });
};

export const groupByMonth = (rows, months) =>
    months.map(({ key }) => {
        const items = rows.filter(r => r.createdAt.toISOString().slice(0, 7) === key);
        return {
            bulan: key,
            jumlahSetoran: items.length,
            totalPoin: items.reduce((sum, r) => sum + r.totalPoin, 0),
        };
    });

export const countByStatus = (rows, keys) => {
    const result = Object.fromEntries(keys.map(k => [k, 0]));
    for (const row of rows) result[row.status] = row._count._all;
    return result;
};

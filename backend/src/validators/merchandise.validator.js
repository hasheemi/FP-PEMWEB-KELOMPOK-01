import { z } from 'zod';

// Multipart mengirim semua nilai sebagai string -> normalisasi di sini
const boolFromForm = z.preprocess(value => {
    if (typeof value === 'string') {
        const v = value.trim().toLowerCase();
        if (v === 'true' || v === '1') return true;
        if (v === 'false' || v === '0') return false;
    }
    return value;
}, z.boolean());

const optionalUrl = z.preprocess(
    value => (value === '' || value === null ? undefined : value),
    z.string().trim().max(255).optional(),
);

export const createMerchandiseSchema = z.object({
    nama: z.string().trim().min(2).max(100),
    poinDibutuhkan: z.coerce.number().int().positive(),
    stok: z.coerce.number().int().min(0).default(0),
    gambarUrl: optionalUrl,
    isActive: boolFromForm.default(true),
});

export const updateMerchandiseSchema = z.object({
    nama: z.string().trim().min(2).max(100).optional(),
    poinDibutuhkan: z.coerce.number().int().positive().optional(),
    stok: z.coerce.number().int().min(0).optional(),
    gambarUrl: optionalUrl,
    isActive: boolFromForm.optional(),
});

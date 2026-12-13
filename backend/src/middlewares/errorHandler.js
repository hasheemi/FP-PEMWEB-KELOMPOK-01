import { Prisma } from '@prisma/client';
import { z } from 'zod';
import multer from 'multer';
import ApiError from '../utils/ApiError.js';
import { MAX_UPLOAD_BYTES } from '../config/env.js';

// handle error

export const notFound = (req, res) => {
    res.status(404).json({ message: `Route ${req.method} ${req.originalUrl} tidak ditemukan` });
};

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        const message =
            err.code === 'LIMIT_FILE_SIZE'
                ? `Ukuran file maksimal ${MAX_UPLOAD_BYTES / (1024 * 1024)}MB`
                : err.message;
        return res.status(400).json({ message });
    }

    if (err instanceof z.ZodError) {
        return res.status(400).json({
            message: 'Validasi gagal',
            details: err.issues.map(i => ({ path: i.path.join('.'), message: i.message })),
        });
    }

    if (err instanceof Prisma.PrismaClientKnownRequestError) {
        if (err.code === 'P2002') {
            const target = err.meta?.target;
            return res.status(409).json({
                message: `Data duplikat: ${Array.isArray(target) ? target.join(', ') : (target ?? 'unique')}`,
            });
        }
        if (err.code === 'P2025') return res.status(404).json({ message: 'Data tidak ditemukan' });
        if (err.code === 'P2003')
            return res.status(400).json({ message: 'Relasi data tidak valid' });
    }

    if (err instanceof ApiError) {
        return res.status(err.status).json({
            message: err.message,
            ...(err.details ? { details: err.details } : {}),
        });
    }

    console.error('[UNHANDLED]', err);
    return res.status(500).json({ message: 'Internal server error' });
};

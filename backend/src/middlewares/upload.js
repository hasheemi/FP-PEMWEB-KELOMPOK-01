import path from 'node:path';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import Busboy from 'busboy';
import { PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';

import {
    ALLOWED_MIME,
    LOCAL_UPLOAD_DIR,
    MB,
    MIME_EXT,
    S3_BUCKET,
    S3_ENDPOINT,
    STORAGE_ENABLED,
} from '../config/env.js';
import { s3 } from '../config/storage.js';
import ApiError from '../utils/ApiError.js';

const formatMb = bytes => `${Math.round(bytes / MB)}MB`;

/* ============================================================================
 * PARSER MULTIPART (busboy, tanpa multer & tanpa file sementara)
 * Mengisi req.body (semua field teks) dan req.file (buffer di memori).
 * ========================================================================== */

export const multipart =
    ({ fileField = 'file', maxBytes, required = false } = {}) =>
    (req, res, next) => {
        const contentType = req.headers['content-type'] || '';
        if (!contentType.includes('multipart/form-data')) return next();

        let busboy;
        try {
            busboy = Busboy({
                headers: req.headers,
                limits: { fileSize: maxBytes, files: 1, fields: 20, fieldSize: 100 * 1024 },
            });
        } catch {
            return next(ApiError.badRequest('Header multipart tidak valid'));
        }

        const fields = {};
        let file = null;
        let failure = null;

        busboy.on('field', (name, value) => {
            fields[name] = value;
        });

        busboy.on('file', (name, stream, info) => {
            if (name !== fileField) {
                stream.resume();
                return;
            }

            const chunks = [];
            let size = 0;

            stream.on('data', chunk => {
                chunks.push(chunk);
                size += chunk.length;
            });

            stream.on('limit', () => {
                failure = ApiError.badRequest(
                    `Ukuran ${fileField} maksimal ${formatMb(maxBytes)}`,
                );
            });

            stream.on('end', () => {
                if (failure) return;
                file = {
                    buffer: Buffer.concat(chunks),
                    mimetype: info.mimeType,
                    originalname: info.filename,
                    size,
                };
            });
        });

        busboy.on('error', err => {
            failure = ApiError.badRequest(`Gagal membaca upload: ${err.message}`);
        });

        busboy.on('close', () => {
            if (failure) return next(failure);
            if (required && !file) {
                return next(ApiError.badRequest(`${fileField} wajib diunggah`));
            }
            req.body = fields;
            req.file = file;
            next();
        });

        req.pipe(busboy);
    };

/* ============================================================================
 * UPLOAD GAMBAR
 * ========================================================================== */

const validateImage = ({ buffer, mimetype, maxBytes }) => {
    if (!buffer?.length) throw ApiError.badRequest('File gambar kosong');
    if (!ALLOWED_MIME.includes(mimetype)) {
        throw ApiError.badRequest('Format gambar harus JPG, PNG, atau WEBP');
    }
    if (buffer.length > maxBytes) {
        throw ApiError.badRequest(`Ukuran gambar maksimal ${formatMb(maxBytes)}`);
    }
};

export const publicUrl = key =>
    `${S3_ENDPOINT.replace(/\/+$/, '')}/${S3_BUCKET}/${key}`;

/**
 * Simpan gambar ke Neon Object Storage.
 * Fallback ke disk lokal bila kredensial storage belum dikonfigurasi.
 * @returns {Promise<{ key: string, url: string, storage: 'neon' | 'local' }>}
 */
export const uploadImage = async ({
    buffer,
    mimetype,
    prefix = 'images',
    maxBytes,
}) => {
    validateImage({ buffer, mimetype, maxBytes });

    const ext = MIME_EXT[mimetype];
    const key = `${prefix}/${new Date().toISOString().slice(0, 10)}/${Date.now()}-${crypto
        .randomUUID()
        .slice(0, 8)}.${ext}`;

    if (STORAGE_ENABLED) {
        await s3.send(
            new PutObjectCommand({
                Bucket: S3_BUCKET,
                Key: key,
                Body: buffer,
                ContentType: mimetype,
                CacheControl: 'public, max-age=31536000, immutable',
            }),
        );
        return { key, url: publicUrl(key), storage: 'neon' };
    }

    // Fallback lokal (storage belum dikonfigurasi)
    const target = path.join(LOCAL_UPLOAD_DIR, key);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, buffer);

    return { key, url: `/${target.replace(/\\/g, '/')}`, storage: 'local' };
};

/** Hapus gambar dari storage (dipakai saat ganti/hapus merchandise). */
export const deleteImage = async key => {
    if (!key) return;
    if (STORAGE_ENABLED) {
        await s3
            .send(new DeleteObjectCommand({ Bucket: S3_BUCKET, Key: key }))
            .catch(() => {});
        return;
    }
    await fs.unlink(path.join(LOCAL_UPLOAD_DIR, key)).catch(() => {});
};

/** Ambil key dari URL yang kita simpan, agar bisa dihapus. */
export const keyFromUrl = url => {
    if (!url) return null;
    const marker = `/${S3_BUCKET}/`;
    const idx = url.indexOf(marker);
    if (idx !== -1) return url.slice(idx + marker.length);
    const localIdx = url.indexOf(`/${LOCAL_UPLOAD_DIR}/`);
    if (localIdx !== -1) return url.slice(localIdx + LOCAL_UPLOAD_DIR.length + 2);
    return null;
};

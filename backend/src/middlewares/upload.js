import path from 'node:path';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import multer from 'multer';
import { ALLOWED_MIME, MAX_UPLOAD_BYTES } from '../config/env.js';
import ApiError from '../utils/ApiError.js';

// file upload sementara pakai multer di direktori
export const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');
await fs.mkdir(UPLOAD_DIR, { recursive: true });

const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

export const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
    fileFilter: (req, file, cb) => {
        if (!ALLOWED_MIME.includes(file.mimetype)) {
            return cb(ApiError.badRequest('File harus berupa gambar (jpg, png, webp)'));
        }
        cb(null, true);
    },
});

export const saveUploadedFoto = async file => {
    if (!file) return null;
    const filename = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}${EXT[file.mimetype]}`;
    await fs.writeFile(path.join(UPLOAD_DIR, filename), file.buffer);
    return `/uploads/${filename}`;
};

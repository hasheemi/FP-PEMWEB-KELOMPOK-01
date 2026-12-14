import 'dotenv/config';

// export semua config
export const PORT = Number(process.env.PORT) || 3005;
export const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
export const JWT_EXPIRES_IN = '7d';
export const BCRYPT_ROUNDS = 10;

/* ============================================================================
 * BATAS UPLOAD GAMBAR
 * ========================================================================== */

export const MB = 1024 * 1024;

// Foto bukti setoran sampah -> 2MB (foto dari kamera HP, kompres di client)
export const MAX_FOTO_BYTES = 2 * MB;

// Gambar merchandise / katalog -> 5MB (foto produk, lebih detail)
export const MAX_GAMBAR_BYTES = 5 * MB;

export const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'];

export const MIME_EXT = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
};

/* ============================================================================
 * NEON OBJECT STORAGE (S3-compatible)
 * Diisi otomatis oleh `neon env pull` / `neon deploy`.
 * ========================================================================== */

export const S3_ENDPOINT = process.env.AWS_ENDPOINT_URL_S3 || '';
export const S3_REGION = process.env.AWS_REGION || 'ap-southeast-1';
export const S3_ACCESS_KEY_ID = process.env.AWS_ACCESS_KEY_ID || '';
export const S3_SECRET_ACCESS_KEY = process.env.AWS_SECRET_ACCESS_KEY || '';
export const S3_BUCKET = process.env.S3_BUCKET || 'wasteresik';

// Object storage aktif hanya jika kredensial Neon terisi
export const STORAGE_ENABLED = Boolean(
    S3_ENDPOINT && S3_ACCESS_KEY_ID && S3_SECRET_ACCESS_KEY,
);

// Folder lokal hanya dipakai sebagai fallback saat storage belum dikonfigurasi
export const LOCAL_UPLOAD_DIR = process.env.LOCAL_UPLOAD_DIR || 'uploads';

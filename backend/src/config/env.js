import 'dotenv/config';

// export semua config
export const PORT = Number(process.env.PORT) || 3005;
export const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
export const JWT_EXPIRES_IN = '7d';
export const BCRYPT_ROUNDS = 10;
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2MB
export const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'];

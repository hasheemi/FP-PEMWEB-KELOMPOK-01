import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../config/env.js';
import ApiError from '../utils/ApiError.js';

// auth
export const auth = (req, res, next) => {
    const [scheme, token] = (req.headers.authorization || '').split(' ');
    // bearer token
    if (scheme !== 'Bearer' || !token) return next(ApiError.unauthorized('Token tidak ditemukan'));

    try {
        const payload = jwt.verify(token, JWT_SECRET);
        req.user = { id: payload.sub, role: payload.role };
        next();
    } catch {
        next(ApiError.unauthorized('Token tidak valid atau kadaluarsa'));
    }
};

// authorisasi
export const authorize =
    (...roles) =>
    (req, res, next) => {
        if (!req.user) return next(ApiError.unauthorized());
        if (!roles.includes(req.user.role))
            return next(ApiError.forbidden('Akses ditolak untuk role ini'));
        next();
    };

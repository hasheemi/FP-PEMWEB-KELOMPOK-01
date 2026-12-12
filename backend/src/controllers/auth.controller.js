import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../config/prisma.js';
import { BCRYPT_ROUNDS, JWT_EXPIRES_IN, JWT_SECRET } from '../config/env.js';
import ApiError from '../utils/ApiError.js';
import { asyncHandler } from '../utils/helpers.js';

const userSelect = {
  id: true,
  nama: true,
  email: true,
  noHp: true,
  role: true,
  poin: true,
  createdAt: true,
};

// POST /auth/register
export const register = asyncHandler(async (req, res) => {
  const { nama, email, password, noHp, role } = req.body;

  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) throw ApiError.conflict('Email sudah terdaftar');

  const user = await prisma.user.create({
    data: { nama, email, noHp, role, password: await bcrypt.hash(password, BCRYPT_ROUNDS) },
    select: userSelect,
  });

  await prisma.logAktivitas.create({
    data: { userId: user.id, aksi: 'REGISTER', entitas: 'User', entitasId: user.id },
  });

  res.status(201).json({ data: user });
});

// POST /auth/login
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw ApiError.unauthorized('Email atau password salah');
  }

  const token = jwt.sign({ sub: user.id, role: user.role }, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
  });

  const { password: _omit, ...safeUser } = user;
  res.json({ data: { token, user: safeUser } });
});

// GET /auth/me
export const me = asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: {
      ...userSelect,
      grup: { select: { grup: { select: { id: true, nama: true, alamat: true, kodeUndangan: true } } } },
      grupDibuat: { select: { id: true, nama: true, kodeUndangan: true } },
    },
  });
  if (!user) throw ApiError.notFound('User tidak ditemukan');

  res.json({ data: { ...user, grup: user.grup.map((g) => g.grup) } });
});

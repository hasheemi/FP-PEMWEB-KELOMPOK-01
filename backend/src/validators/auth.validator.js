import { z } from 'zod';

export const registerSchema = z.object({
  nama: z.string().trim().min(2, 'Nama minimal 2 karakter').max(100),
  email: z.string().trim().toLowerCase().email('Email tidak valid'),
  password: z.string().min(6, 'Password minimal 6 karakter').max(72),
  noHp: z.string().trim().max(20).optional(),
  role: z.enum(['WARGA', 'PEMBINA']).default('WARGA'),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Email tidak valid'),
  password: z.string().min(1, 'Password wajib diisi'),
});

import { z } from 'zod';

export const createGrupSchema = z.object({
  nama: z.string().trim().min(2).max(100),
  alamat: z.string().trim().max(255).optional(),
});

export const joinGrupSchema = z.object({
  kodeUndangan: z.string().trim().min(4).max(12),
});

export const grupAnggotaQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().optional(),
});

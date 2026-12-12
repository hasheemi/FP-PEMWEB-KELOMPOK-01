import { z } from 'zod';

export const createMerchandiseSchema = z.object({
  nama: z.string().trim().min(2).max(100),
  poinDibutuhkan: z.coerce.number().int().positive(),
  stok: z.coerce.number().int().min(0).default(0),
  gambarUrl: z.string().trim().max(255).optional(),
  isActive: z.boolean().default(true),
});

export const updateMerchandiseSchema = createMerchandiseSchema.partial();

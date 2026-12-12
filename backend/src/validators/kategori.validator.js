import { z } from 'zod';

export const createKategoriSchema = z.object({
  nama: z.string().trim().min(2).max(100),
  satuan: z.enum(['KG', 'PCS']).default('KG'),
  poinPerSatuan: z.coerce.number().int().positive('Poin harus > 0'),
  isActive: z.boolean().default(true),
});

export const updateKategoriSchema = createKategoriSchema.partial();

import { z } from 'zod';

const detailSchema = z
  .array(
    z.object({
      kategoriId: z.coerce.number().int().positive(),
      jumlah: z.coerce.number().positive('Jumlah harus > 0'),
    }),
  )
  .min(1, 'Minimal 1 detail setoran')
  .max(20, 'Maksimal 20 detail')
  .refine(
    (items) => new Set(items.map((i) => i.kategoriId)).size === items.length,
    'Kategori tidak boleh duplikat dalam satu setoran',
  );

export const createSetoranSchema = z.object({
  grupId: z.coerce.number().int().positive(),
  catatan: z.string().trim().max(500).optional(),
  // multipart: dikirim sebagai JSON string, jadi di-parse dulu
  detail: z.preprocess(
    (val) => {
      if (typeof val !== 'string') return val;
      try {
        return JSON.parse(val);
      } catch {
        return val;
      }
    },
    detailSchema,
  ),
});

export const tolakSetoranSchema = z.object({
  alasan: z.string().trim().min(3, 'Alasan minimal 3 karakter').max(255),
});

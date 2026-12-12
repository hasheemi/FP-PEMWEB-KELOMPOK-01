import { z } from 'zod';

export const createPenukaranSchema = z.object({
  detail: z
    .array(
      z.object({
        merchandiseId: z.coerce.number().int().positive(),
        jumlah: z.coerce.number().int().positive('Jumlah harus > 0'),
      }),
    )
    .min(1, 'Minimal 1 merchandise')
    .max(20)
    .refine(
      (items) => new Set(items.map((i) => i.merchandiseId)).size === items.length,
      'Merchandise tidak boleh duplikat',
    ),
});

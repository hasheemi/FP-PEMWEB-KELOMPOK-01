import { z } from 'zod';

export const dashboardPembinaQuerySchema = z.object({
  grupId: z.coerce.number().int().positive().optional(),
});

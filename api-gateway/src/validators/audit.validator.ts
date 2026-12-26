import { z } from 'zod';
import { objectIdSchema } from './product.validator';

export const listAuditLogsQuerySchema = z.object({
  taskId: objectIdSchema.optional(),
  agent: z.string().trim().max(64).optional(),
  action: z.string().trim().max(64).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

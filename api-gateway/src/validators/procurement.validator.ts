import { z } from 'zod';
import { objectIdSchema } from './product.validator';

export const listPurchaseOrdersQuerySchema = z.object({
  status: z
    .enum(['draft', 'pending_approval', 'approved', 'ordered', 'received', 'rejected'])
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const purchaseOrderIdParamSchema = z.object({
  id: objectIdSchema,
});

export const listSuppliersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

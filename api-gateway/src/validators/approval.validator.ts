import { z } from 'zod';
import { objectIdSchema } from './product.validator';

export const listApprovalsQuerySchema = z.object({
  status: z.enum(['pending', 'approved', 'rejected', 'expired']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const approvalIdParamSchema = z.object({
  id: objectIdSchema,
});

export const rejectApprovalSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(5, 'Rejection reason must be at least 5 characters')
      .max(300, 'Rejection reason must not exceed 300 characters'),
  })
  .strict();

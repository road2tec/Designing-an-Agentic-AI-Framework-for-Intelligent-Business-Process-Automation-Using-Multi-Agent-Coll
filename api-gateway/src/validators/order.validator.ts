import { z } from 'zod';
import { objectIdSchema } from './product.validator';

export const listOrdersQuerySchema = z.object({
  status: z
    .enum(['pending', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled'])
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const orderIdParamSchema = z.object({
  id: objectIdSchema,
});

export const updateOrderStatusSchema = z
  .object({
    status: z.enum(['confirmed', 'packed', 'shipped', 'delivered']),
  })
  .strict();

export const createOrderSchema = z
  .object({
    items: z
      .array(
        z.object({
          productId: objectIdSchema,
          quantity: z.coerce.number().int().min(1).max(50),
        }),
      )
      .min(1, 'At least one item is required'),
  })
  .strict();

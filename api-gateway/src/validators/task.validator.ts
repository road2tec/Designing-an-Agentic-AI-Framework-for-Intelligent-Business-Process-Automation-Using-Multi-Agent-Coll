import { z } from 'zod';
import { objectIdSchema } from './product.validator';

export const createTaskSchema = z
  .object({
    text: z.string().trim().min(2, 'Task text is required').max(1000),
    idempotencyKey: z.string().trim().min(4, 'idempotencyKey is required').max(128),
  })
  .strict();

export const listTasksQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const taskIdParamSchema = z.object({
  id: objectIdSchema,
});

export const taskEventsQuerySchema = z.object({
  after: z.coerce.number().int().min(0).default(0),
});

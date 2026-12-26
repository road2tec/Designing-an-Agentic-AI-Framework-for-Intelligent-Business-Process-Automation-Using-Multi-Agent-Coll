import { z } from 'zod';
import { passwordSchema } from './auth.validator';
import { objectIdSchema } from './product.validator';

const userRoleEnum = z.enum(['staff', 'manager', 'customer', 'owner']);

export const listUsersQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  role: userRoleEnum.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const createUserSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email('Valid email is required').toLowerCase(),
    phone: z.string().trim().min(7).max(20),
    password: passwordSchema,
    role: userRoleEnum,
  })
  .strict();

export const updateUserSchema = z
  .object({
    role: userRoleEnum.optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine(
    (data) => data.role !== undefined || data.isActive !== undefined,
    { message: 'At least one of role or isActive must be provided' },
  );

export const userIdParamSchema = z.object({
  id: objectIdSchema,
});

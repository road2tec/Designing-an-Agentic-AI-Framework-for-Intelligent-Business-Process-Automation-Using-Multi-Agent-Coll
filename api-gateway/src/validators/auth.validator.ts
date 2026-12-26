import { z } from 'zod';

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .refine(
    (val) => Buffer.byteLength(val, 'utf8') <= 72,
    'Password must not exceed 72 bytes',
  )
  .refine(
    (val) => /[a-zA-Z]/.test(val) && /[0-9]/.test(val),
    'Password must contain at least one letter and one number',
  );

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
    email: z.string().trim().email('Valid email is required').toLowerCase(),
    phone: z.string().trim().min(7, 'Valid phone number is required').max(20),
    password: passwordSchema,
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().email('Valid email is required').toLowerCase(),
    password: z.string().min(1, 'Password is required'),
  })
  .strict();

export const updateMeSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    phone: z.string().trim().min(7).max(20).optional(),
  })
  .strict()
  .refine(
    (data) => data.name !== undefined || data.phone !== undefined,
    { message: 'At least one of name or phone must be provided' },
  );

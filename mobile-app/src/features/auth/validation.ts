import { z } from 'zod';

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .refine(
    (val) => new TextEncoder().encode(val).length <= 72,
    'Password must not exceed 72 bytes',
  )
  .refine(
    (val) => /[a-zA-Z]/.test(val) && /[0-9]/.test(val),
    'Password must contain at least one letter and one number',
  );

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
    email: z.string().trim().email('Enter a valid email address'),
    phone: z.string().trim().min(7, 'Enter a valid phone number').max(20),
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export type RegisterFormValues = z.infer<typeof registerSchema>;

export const profileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  phone: z.string().trim().min(7, 'Enter a valid phone number').max(20),
});

export type ProfileFormValues = z.infer<typeof profileSchema>;

export function getPasswordRuleChecks(password: string) {
  const byteLength = new TextEncoder().encode(password).length;
  return {
    minLength: password.length >= 8,
    hasLetter: /[a-zA-Z]/.test(password),
    hasNumber: /[0-9]/.test(password),
    withinMaxBytes: byteLength <= 72,
  };
}

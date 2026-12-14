import { z } from 'zod';

export const completeProfileSchema = z.object({
  displayName: z.string().trim().min(1).max(80),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3)
    .max(20)
    .regex(/^[a-z0-9_]+$/, 'Use lowercase letters, numbers, and underscores'),
});

export type CompleteProfileInput = z.infer<typeof completeProfileSchema>;
